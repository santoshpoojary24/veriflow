import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { maskRecipient } from '@/lib/otp';
import { jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspace_id');
    const rangeParam = url.searchParams.get('range') === '30d' ? 30 : 7;

    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const [totalsRes, seriesRes, recentRes, quotaRes, keysRes] = await Promise.all([
      query<{
        total_sent: string;
        verified: string;
        failed: string;
        expired: string;
        avg_latency_ms: string | null;
      }>(
        `SELECT
           COUNT(*)::text AS total_sent,
           COUNT(*) FILTER (WHERE status = 'verified')::text AS verified,
           COUNT(*) FILTER (WHERE status = 'failed')::text AS failed,
           COUNT(*) FILTER (WHERE status = 'expired' OR (status = 'sent' AND expires_at <= NOW()))::text AS expired,
           ROUND(AVG(latency_ms))::text AS avg_latency_ms
         FROM otp_requests
         WHERE workspace_id = $1
           AND created_at >= NOW() - ($2::int * INTERVAL '1 day')`,
        [workspaceId, rangeParam]
      ),
      query<{
        day: string;
        sent: string;
        verified: string;
        failed: string;
      }>(
        `WITH days AS (
           SELECT generate_series(
             date_trunc('day', NOW() - (($2::int - 1) * INTERVAL '1 day')),
             date_trunc('day', NOW()),
             INTERVAL '1 day'
           ) AS day
         )
         SELECT
           to_char(d.day, 'YYYY-MM-DD') AS day,
           COUNT(o.id)::text AS sent,
           COUNT(o.id) FILTER (WHERE o.status = 'verified')::text AS verified,
           COUNT(o.id) FILTER (WHERE o.status IN ('failed', 'expired'))::text AS failed
         FROM days d
         LEFT JOIN otp_requests o
           ON o.workspace_id = $1
          AND date_trunc('day', o.created_at) = d.day
         GROUP BY d.day
         ORDER BY d.day ASC`,
        [workspaceId, rangeParam]
      ),
      query<{
        id: string;
        recipient: string;
        channel: string;
        status: string;
        attempts: number;
        latency_ms: number | null;
        created_at: string;
        verified_at: string | null;
        expires_at: string;
      }>(
        `SELECT id, recipient, channel, status, attempts, latency_ms, created_at, verified_at, expires_at
         FROM otp_requests
         WHERE workspace_id = $1
         ORDER BY created_at DESC
         LIMIT 12`,
        [workspaceId]
      ),
      query<{ used: string }>(
        `SELECT COUNT(*)::text AS used
         FROM otp_requests
         WHERE workspace_id = $1 AND created_at >= date_trunc('month', NOW())`,
        [workspaceId]
      ),
      query<{ active_keys: string }>(
        `SELECT COUNT(*)::text AS active_keys
         FROM api_keys
         WHERE workspace_id = $1 AND revoked = FALSE`,
        [workspaceId]
      ),
    ]);

    const t = totalsRes.rows[0];
    const totalSent = parseInt(t?.total_sent ?? '0', 10);
    const verified = parseInt(t?.verified ?? '0', 10);
    const failed = parseInt(t?.failed ?? '0', 10);
    const expired = parseInt(t?.expired ?? '0', 10);
    const successRate = totalSent > 0 ? Number(((verified / totalSent) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      success: true,
      range: `${rangeParam}d`,
      summary: {
        total_sent: totalSent,
        verified,
        failed: failed + expired,
        success_rate: successRate,
        avg_latency_ms: t?.avg_latency_ms ? parseInt(t.avg_latency_ms, 10) : 0,
        monthly_used: parseInt(quotaRes.rows[0]?.used ?? '0', 10),
        monthly_limit: 500,
        active_keys: parseInt(keysRes.rows[0]?.active_keys ?? '0', 10),
      },
      series: seriesRes.rows.map((r) => ({
        day: r.day,
        sent: parseInt(r.sent, 10),
        verified: parseInt(r.verified, 10),
        failed: parseInt(r.failed, 10),
      })),
      recent: recentRes.rows.map((r) => ({
        id: r.id,
        recipient: maskRecipient(r.recipient),
        channel: r.channel,
        status:
          r.status === 'sent' && new Date(r.expires_at).getTime() <= Date.now()
            ? 'expired'
            : r.status,
        attempts: r.attempts,
        latency_ms: r.latency_ms,
        created_at: r.created_at,
        verified_at: r.verified_at,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load analytics';
    return jsonError(message, 500);
  }
}
