import { runInBackground } from '@/lib/background';
import { NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/apikey';
import { query } from '@/lib/db';
import { maskRecipient, verifyOtpHash } from '@/lib/otp';
import { getClientIp, jsonError } from '@/lib/utils';
import { verifyOtpSchema } from '@/lib/validation';
import { dispatchWorkspaceWebhooks } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

interface OtpRow {
  id: string;
  workspace_id: string;
  recipient: string;
  code_hash: string;
  code_salt: string;
  status: string;
  attempts: number;
  max_attempts: number;
  expires_at: string;
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request);

  try {
    const auth = await authenticateApiKey(request, 'otp:verify', clientIp);
    if (!auth.ok) {
      return jsonError(auth.error, auth.status);
    }
    const { key } = auth;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('invalid_json', 400);
    }

    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('invalid_request', 400, {
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { otp_id, recipient, code } = parsed.data;

    const lookup = otp_id
      ? await query<OtpRow>(
          `SELECT id, workspace_id, recipient, code_hash, code_salt, status, attempts, max_attempts, expires_at
           FROM otp_requests
           WHERE id = $1 AND workspace_id = $2
           LIMIT 1`,
          [otp_id, key.workspace_id]
        )
      : await query<OtpRow>(
          `SELECT id, workspace_id, recipient, code_hash, code_salt, status, attempts, max_attempts, expires_at
           FROM otp_requests
           WHERE recipient = $1 AND workspace_id = $2 AND status = 'sent'
           ORDER BY created_at DESC
           LIMIT 1`,
          [recipient, key.workspace_id]
        );

    const record = lookup.rows[0];
    if (!record) {
      return jsonError('otp_not_found', 404);
    }

    if (record.status === 'verified') {
      return jsonError('otp_already_verified', 400);
    }

    if (record.status === 'failed' || record.attempts >= record.max_attempts) {
      return jsonError('max_attempts_exceeded', 400, { attempts_remaining: 0 });
    }

    if (new Date(record.expires_at).getTime() <= Date.now() || record.status === 'expired') {
      if (record.status !== 'expired') {
        await query(`UPDATE otp_requests SET status = 'expired' WHERE id = $1`, [record.id]);
        await runInBackground(dispatchWorkspaceWebhooks(key.workspace_id, 'otp.expired', {
          otp_id: record.id,
          recipient: maskRecipient(record.recipient),
        }));
      }
      return jsonError('otp_expired', 400);
    }

    const isValid = verifyOtpHash(code, record.code_hash, record.workspace_id, record.code_salt);

    if (!isValid) {
      const nextAttempts = record.attempts + 1;
      const exhausted = nextAttempts >= record.max_attempts;
      const nextStatus = exhausted ? 'failed' : record.status;

      await query(
        `UPDATE otp_requests
         SET attempts = $2, status = $3
         WHERE id = $1`,
        [record.id, nextAttempts, nextStatus]
      );

      if (exhausted) {
        await query(
          `INSERT INTO activity_logs (workspace_id, action, metadata)
           VALUES ($1, 'otp.failed', $2::jsonb)`,
          [
            key.workspace_id,
            JSON.stringify({ otp_id: record.id, recipient: maskRecipient(record.recipient), reason: 'max_attempts' }),
          ]
        );
        await runInBackground(dispatchWorkspaceWebhooks(key.workspace_id, 'otp.failed', {
          otp_id: record.id,
          recipient: maskRecipient(record.recipient),
          reason: 'max_attempts_exceeded',
        }));
      }

      return jsonError(exhausted ? 'max_attempts_exceeded' : 'invalid_code', 400, {
        attempts_remaining: Math.max(0, record.max_attempts - nextAttempts),
      });
    }

    await query(
      `UPDATE otp_requests
       SET status = 'verified', attempts = attempts + 1, verified_at = NOW()
       WHERE id = $1`,
      [record.id]
    );

    await query(
      `INSERT INTO activity_logs (workspace_id, action, metadata)
       VALUES ($1, 'otp.verified', $2::jsonb)`,
      [
        key.workspace_id,
        JSON.stringify({ otp_id: record.id, recipient: maskRecipient(record.recipient) }),
      ]
    );

    await runInBackground(dispatchWorkspaceWebhooks(key.workspace_id, 'otp.verified', {
      otp_id: record.id,
      recipient: maskRecipient(record.recipient),
      verified_at: new Date().toISOString(),
    }));

    return NextResponse.json({
      success: true,
      verified: true,
      otp_id: record.id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'internal_error';
    return jsonError('internal_error', 500, { message });
  }
}
