import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { createWebhookSchema } from '@/lib/validation';
import { generateWebhookSecret } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const workspaceId = new URL(request.url).searchParams.get('workspace_id');
    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const result = await query<{
      id: string;
      workspace_id: string;
      url: string;
      events: string[];
      active: boolean;
      created_at: string;
      delivery_count: string;
      last_status: number | null;
    }>(
      `SELECT
         w.id, w.workspace_id, w.url, w.events, w.active, w.created_at,
         (SELECT COUNT(*)::text FROM webhook_deliveries d WHERE d.webhook_id = w.id) AS delivery_count,
         (SELECT d.status_code FROM webhook_deliveries d WHERE d.webhook_id = w.id ORDER BY d.created_at DESC LIMIT 1) AS last_status
       FROM webhooks w
       WHERE w.workspace_id = $1
       ORDER BY w.created_at DESC`,
      [workspaceId]
    );

    return NextResponse.json({
      success: true,
      webhooks: result.rows.map((r) => ({
        ...r,
        delivery_count: parseInt(r.delivery_count, 10),
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load webhooks';
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = createWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const access = await requireWorkspaceAccess(user.id, parsed.data.workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    const secret = generateWebhookSecret();
    const inserted = await query(
      `INSERT INTO webhooks (workspace_id, url, secret, events, active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, workspace_id, url, events, active, created_at`,
      [parsed.data.workspace_id, parsed.data.url, secret, parsed.data.events]
    );

    return NextResponse.json(
      {
        success: true,
        webhook: { ...inserted.rows[0], delivery_count: 0, last_status: null },
        signing_secret: secret,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create webhook';
    return jsonError(message, 500);
  }
}
