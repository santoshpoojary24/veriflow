import { NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/apikey';
import { query } from '@/lib/db';
import { maskRecipient } from '@/lib/otp';
import { getClientIp, jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: { id: string } }
) {
  const clientIp = getClientIp(request);

  try {
    const auth = await authenticateApiKey(request, 'otp:verify', clientIp);
    if (!auth.ok) {
      return jsonError(auth.error, auth.status);
    }

    const otpId = context.params.id;
    const result = await query<{
      id: string;
      recipient: string;
      channel: string;
      status: string;
      attempts: number;
      max_attempts: number;
      expires_at: string;
      created_at: string;
      verified_at: string | null;
    }>(
      `SELECT id, recipient, channel, status, attempts, max_attempts, expires_at, created_at, verified_at
       FROM otp_requests
       WHERE id = $1 AND workspace_id = $2
       LIMIT 1`,
      [otpId, auth.key.workspace_id]
    );

    const row = result.rows[0];
    if (!row) {
      return jsonError('otp_not_found', 404);
    }

    const effectiveStatus =
      row.status === 'sent' && new Date(row.expires_at).getTime() <= Date.now()
        ? 'expired'
        : row.status;

    return NextResponse.json({
      success: true,
      otp_id: row.id,
      recipient: maskRecipient(row.recipient),
      channel: row.channel,
      status: effectiveStatus,
      attempts: row.attempts,
      max_attempts: row.max_attempts,
      expires_at: row.expires_at,
      created_at: row.created_at,
      verified_at: row.verified_at,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'internal_error';
    return jsonError('internal_error', 500, { message });
  }
}
