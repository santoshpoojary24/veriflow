import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { deliverWebhook, type WebhookEvent } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const wh = await query<{ id: string; workspace_id: string; url: string; secret: string; events: WebhookEvent[] }>(
      'SELECT id, workspace_id, url, secret, events FROM webhooks WHERE id = $1 LIMIT 1',
      [context.params.id]
    );
    const record = wh.rows[0];
    if (!record) return jsonError('Webhook not found', 404);

    const access = await requireWorkspaceAccess(user.id, record.workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    const event: WebhookEvent = record.events[0] ?? 'otp.sent';
    const delivery = await deliverWebhook({
      webhookId: record.id,
      url: record.url,
      secret: record.secret,
      event,
      data: {
        ping: true,
        workspace_id: record.workspace_id,
        triggered_by: user.email,
      },
    });

    return NextResponse.json({ success: delivery.success, delivery });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to deliver webhook test';
    return jsonError(message, 500);
  }
}
