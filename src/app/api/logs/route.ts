import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { maskRecipient } from '@/lib/otp';
import { escapeCsvCell, jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspace_id');
    const statusFilter = url.searchParams.get('status') || 'all';
    const format = url.searchParams.get('format') || 'json';
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10)));

    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const params: unknown[] = [workspaceId];
    let where = 'WHERE o.workspace_id = $1';
    if (statusFilter !== 'all' && ['pending', 'sent', 'verified', 'failed', 'expired'].includes(statusFilter)) {
      params.push(statusFilter);
      where += ` AND o.status = $${params.length}`;
    }

    params.push(limit);

    const result = await query<{
      id: string;
      recipient: string;
      channel: string;
      status: string;
      attempts: number;
      max_attempts: number;
      latency_ms: number | null;
      key_prefix: string | null;
      expires_at: string;
      verified_at: string | null;
      created_at: string;
    }>(
      `SELECT
         o.id, o.recipient, o.channel, o.status, o.attempts, o.max_attempts,
         o.latency_ms, k.key_prefix, o.expires_at, o.verified_at, o.created_at
       FROM otp_requests o
       LEFT JOIN api_keys k ON k.id = o.api_key_id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${params.length}`,
      params
    );

    const rows = result.rows.map((r) => ({
      id: r.id,
      recipient: maskRecipient(r.recipient),
      channel: r.channel,
      status:
        r.status === 'sent' && new Date(r.expires_at).getTime() <= Date.now()
          ? 'expired'
          : r.status,
      attempts: r.attempts,
      max_attempts: r.max_attempts,
      latency_ms: r.latency_ms,
      key_prefix: r.key_prefix,
      created_at: r.created_at,
      verified_at: r.verified_at,
    }));

    if (format === 'csv') {
      const header = ['otp_id', 'recipient', 'channel', 'status', 'attempts', 'latency_ms', 'key_prefix', 'created_at', 'verified_at'];
      const csvLines = [
        header.join(','),
        ...rows.map((r) =>
          [
            r.id,
            r.recipient,
            r.channel,
            r.status,
            r.attempts,
            r.latency_ms ?? '',
            r.key_prefix ?? '',
            r.created_at,
            r.verified_at ?? '',
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];

      return new NextResponse(csvLines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="veriflow-otp-logs.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, logs: rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch logs';
    return jsonError(message, 500);
  }
}
