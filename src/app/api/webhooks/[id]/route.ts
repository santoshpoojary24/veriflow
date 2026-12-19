import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { updateWebhookSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const wh = await query<{ id: string; workspace_id: string; url: string; events: string[]; active: boolean }>(
      'SELECT id, workspace_id, url, events, active FROM webhooks WHERE id = $1 LIMIT 1',
      [context.params.id]
    );
    if (!wh.rows[0]) return jsonError('Webhook not found', 404);

    const access = await requireWorkspaceAccess(user.id, wh.rows[0].workspace_id);
    if (!access) return jsonError('Forbidden', 403);

    const deliveries = await query(
      `SELECT id, event, status_code, attempts, success, error, created_at
       FROM webhook_deliveries
       WHERE webhook_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [context.params.id]
    );

    return NextResponse.json({
      success: true,
      webhook: wh.rows[0],
      deliveries: deliveries.rows,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load webhook details';
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const wh = await query<{ workspace_id: string }>(
      'SELECT workspace_id FROM webhooks WHERE id = $1 LIMIT 1',
      [context.params.id]
    );
    if (!wh.rows[0]) return jsonError('Webhook not found', 404);

    const access = await requireWorkspaceAccess(user.id, wh.rows[0].workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    const body = await request.json().catch(() => null);
    const parsed = updateWebhookSchema.safeParse(body);
    if (!parsed.success) return jsonError('Validation failed', 400);

    const updates: string[] = [];
    const params: unknown[] = [context.params.id];
    let idx = 2;

    if (parsed.data.url !== undefined) {
      updates.push(`url = $${idx++}`);
      params.push(parsed.data.url);
    }
    if (parsed.data.events !== undefined) {
      updates.push(`events = $${idx++}`);
      params.push(parsed.data.events);
    }
    if (parsed.data.active !== undefined) {
      updates.push(`active = $${idx++}`);
      params.push(parsed.data.active);
    }

    if (updates.length === 0) return jsonError('Nothing to update', 400);

    const res = await query(
      `UPDATE webhooks SET ${updates.join(', ')}
       WHERE id = $1
       RETURNING id, workspace_id, url, events, active, created_at`,
      params
    );

    return NextResponse.json({ success: true, webhook: res.rows[0] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update webhook';
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const wh = await query<{ workspace_id: string }>(
      'SELECT workspace_id FROM webhooks WHERE id = $1 LIMIT 1',
      [context.params.id]
    );
    if (!wh.rows[0]) return jsonError('Webhook not found', 404);

    const access = await requireWorkspaceAccess(user.id, wh.rows[0].workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    await query('DELETE FROM webhooks WHERE id = $1', [context.params.id]);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete webhook';
    return jsonError(message, 500);
  }
}
