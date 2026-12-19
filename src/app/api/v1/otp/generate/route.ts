import { runInBackground } from '@/lib/background';
import { NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/apikey';
import { query } from '@/lib/db';
import { sendOtpEmail } from '@/lib/email';
import type { EmailTemplateConfig } from '@/lib/email-template';
import { generateOtpCode, generateOtpSalt, hashOtpCode, maskRecipient } from '@/lib/otp';
import { checkApiKeyRateLimit, checkRecipientRateLimit } from '@/lib/ratelimit';
import { sendOtpSms } from '@/lib/sms';
import { getClientIp, jsonError } from '@/lib/utils';
import { generateOtpSchema } from '@/lib/validation';
import { dispatchWorkspaceWebhooks } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;


async function getWorkspaceEmailTemplate(
  workspaceId: string
): Promise<Partial<EmailTemplateConfig> | null> {
  try {
    const res = await query<EmailTemplateConfig>(
      `SELECT preset_id, sender_name, subject, logo_url, badge_text, headline,
              body_text, footer_text, accent_color, background_color, card_color,
              text_color, code_bg_color, code_text_color, border_radius,
              show_expiry_badge, show_security_tip
       FROM email_templates
       WHERE workspace_id = $1
       LIMIT 1`,
      [workspaceId]
    );
    return res.rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const clientIp = getClientIp(request);

  try {
    const auth = await authenticateApiKey(request, 'otp:generate', clientIp);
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

    const parsed = generateOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('invalid_recipient', 400, {
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const data = parsed.data;
    const idempotencyKey =
      data.idempotency_key || request.headers.get('idempotency-key')?.trim() || null;

    if (idempotencyKey) {
      const existing = await query<{
        id: string;
        status: string;
        expires_at: string;
      }>(
        `SELECT id, status, expires_at
         FROM otp_requests
         WHERE workspace_id = $1 AND idempotency_key = $2
         LIMIT 1`,
        [key.workspace_id, idempotencyKey]
      );
      if (existing.rows[0]) {
        const row = existing.rows[0];
        const expiresIn = Math.max(
          0,
          Math.floor((new Date(row.expires_at).getTime() - Date.now()) / 1000)
        );
        return NextResponse.json({
          success: true,
          otp_id: row.id,
          expires_in: expiresIn,
          status: row.status,
          idempotent_replay: true,
        });
      }
    }

    const [keyLimit, recipientLimit] = await Promise.all([
      checkApiKeyRateLimit(key.id),
      checkRecipientRateLimit(key.workspace_id, data.recipient),
    ]);

    if (!keyLimit.allowed || !recipientLimit.allowed) {
      return jsonError('rate_limited', 429, {
        retry_after_ms: Math.max(0, (keyLimit.allowed ? recipientLimit.reset : keyLimit.reset) - Date.now()),
      });
    }

    const usageResult = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM otp_requests
       WHERE workspace_id = $1
         AND created_at >= date_trunc('month', NOW())`,
      [key.workspace_id]
    );
    const monthlyCount = parseInt(usageResult.rows[0]?.count ?? '0', 10);
    if (monthlyCount >= 500) {
      return jsonError('monthly_quota_exceeded', 429, {
        limit: 500,
        used: monthlyCount,
      });
    }

    const length = data.length ?? key.otp_length;
    const expiry = data.expiry ?? key.otp_expiry_seconds;
    const otpType = data.type ?? key.otp_type;

    const code = generateOtpCode(length, otpType);
    const salt = generateOtpSalt();
    const codeHash = hashOtpCode(code, key.workspace_id, salt);
    const expiresAt = new Date(Date.now() + expiry * 1000);

    const inserted = await query<{ id: string }>(
      `INSERT INTO otp_requests (
         workspace_id, api_key_id, recipient, channel, code_hash, code_salt,
         status, max_attempts, idempotency_key, metadata, expires_at, last_sent_at, ip_address
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', 5, $7, $8::jsonb, $9, NOW(), $10::inet)
       RETURNING id`,
      [
        key.workspace_id,
        key.id,
        data.recipient,
        data.channel,
        codeHash,
        salt,
        idempotencyKey,
        JSON.stringify(data.metadata ?? {}),
        expiresAt.toISOString(),
        clientIp,
      ]
    );

    const otpId = inserted.rows[0].id;

    try {
      if (data.channel === 'sms') {
        await sendOtpSms({
          to: data.recipient,
          code,
          workspaceName: key.workspace_name,
          expirySeconds: expiry,
          idempotencyKey: idempotencyKey ?? otpId,
        });
      } else {
        const template = await getWorkspaceEmailTemplate(key.workspace_id);
        await sendOtpEmail({
          to: data.recipient,
          code,
          workspaceName: key.workspace_name,
          expirySeconds: expiry,
          template,
        });
      }
    } catch (deliveryErr) {
      const latencyMs = Date.now() - startedAt;
      await query(
        `UPDATE otp_requests SET status = 'failed', latency_ms = $2 WHERE id = $1`,
        [otpId, latencyMs]
      );
      const message = deliveryErr instanceof Error ? deliveryErr.message : 'delivery_failed';
      return jsonError(
        data.channel === 'sms' ? 'sms_delivery_failed' : 'email_delivery_failed',
        502,
        { message, otp_id: otpId }
      );
    }

    const latencyMs = Date.now() - startedAt;
    await query(
      `UPDATE otp_requests SET status = 'sent', latency_ms = $2 WHERE id = $1`,
      [otpId, latencyMs]
    );

    await query(
      `INSERT INTO activity_logs (workspace_id, action, metadata)
       VALUES ($1, 'otp.sent', $2::jsonb)`,
      [
        key.workspace_id,
        JSON.stringify({
          otp_id: otpId,
          channel: data.channel,
          recipient: maskRecipient(data.recipient),
          mode: key.mode,
          latency_ms: latencyMs,
        }),
      ]
    );

    await runInBackground(dispatchWorkspaceWebhooks(key.workspace_id, 'otp.sent', {
      otp_id: otpId,
      recipient: maskRecipient(data.recipient),
      channel: data.channel,
      expires_in: expiry,
      mode: key.mode,
    }));

    return NextResponse.json({
      success: true,
      otp_id: otpId,
      channel: data.channel,
      expires_in: expiry,
      status: 'sent',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'internal_error';
    return jsonError('internal_error', 500, { message });
  }
}
