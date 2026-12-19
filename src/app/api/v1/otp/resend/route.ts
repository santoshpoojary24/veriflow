import { runInBackground } from '@/lib/background';
import { NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/apikey';
import { query } from '@/lib/db';
import { sendOtpEmail } from '@/lib/email';
import type { EmailTemplateConfig } from '@/lib/email-template';
import { generateOtpCode, generateOtpSalt, hashOtpCode, maskRecipient } from '@/lib/otp';
import { checkRecipientRateLimit } from '@/lib/ratelimit';
import { sendOtpSms } from '@/lib/sms';
import { getClientIp, jsonError } from '@/lib/utils';
import { resendOtpSchema } from '@/lib/validation';
import { dispatchWorkspaceWebhooks } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const COOLDOWN_SECONDS = 30;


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

    const parsed = resendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('invalid_request', 400, {
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const lookup = await query<{
      id: string;
      recipient: string;
      channel: 'email' | 'sms';
      status: string;
      last_sent_at: string;
    }>(
      `SELECT id, recipient, channel, status, last_sent_at
       FROM otp_requests
       WHERE id = $1 AND workspace_id = $2
       LIMIT 1`,
      [parsed.data.otp_id, key.workspace_id]
    );

    const record = lookup.rows[0];
    if (!record) {
      return jsonError('otp_not_found', 404);
    }

    if (record.status === 'verified') {
      return jsonError('otp_already_verified', 400);
    }

    const elapsedSeconds = (Date.now() - new Date(record.last_sent_at).getTime()) / 1000;
    if (elapsedSeconds < COOLDOWN_SECONDS) {
      return jsonError('cooldown_active', 429, {
        retry_after_seconds: Math.ceil(COOLDOWN_SECONDS - elapsedSeconds),
      });
    }

    const recipientLimit = await checkRecipientRateLimit(key.workspace_id, record.recipient);
    if (!recipientLimit.allowed) {
      return jsonError('rate_limited', 429);
    }

    const code = generateOtpCode(key.otp_length, key.otp_type);
    const salt = generateOtpSalt();
    const codeHash = hashOtpCode(code, key.workspace_id, salt);
    const expiresAt = new Date(Date.now() + key.otp_expiry_seconds * 1000);

    if (record.channel === 'sms') {
      await sendOtpSms({
        to: record.recipient,
        code,
        workspaceName: key.workspace_name,
        expirySeconds: key.otp_expiry_seconds,
      });
    } else {
      const template = await getWorkspaceEmailTemplate(key.workspace_id);
      await sendOtpEmail({
        to: record.recipient,
        code,
        workspaceName: key.workspace_name,
        expirySeconds: key.otp_expiry_seconds,
        template,
      });
    }

    const latencyMs = Date.now() - startedAt;
    await query(
      `UPDATE otp_requests
       SET code_hash = $2,
           code_salt = $3,
           status = 'sent',
           attempts = 0,
           expires_at = $4,
           last_sent_at = NOW(),
           latency_ms = $5
       WHERE id = $1`,
      [record.id, codeHash, salt, expiresAt.toISOString(), latencyMs]
    );

    await runInBackground(dispatchWorkspaceWebhooks(key.workspace_id, 'otp.sent', {
      otp_id: record.id,
      channel: record.channel,
      recipient: maskRecipient(record.recipient),
      resent: true,
      expires_in: key.otp_expiry_seconds,
    }));

    return NextResponse.json({
      success: true,
      otp_id: record.id,
      channel: record.channel,
      expires_in: key.otp_expiry_seconds,
      status: 'sent',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'internal_error';
    return jsonError('internal_error', 500, { message });
  }
}
