import { getAppUrl, requireEnv } from './env';

const TEXTBEE_SEND_URL = 'https://api.textbee.dev/api/v1/gateway/send-sms';

export function normalizePhoneNumber(phone: string): string {
  return phone.trim().replace(/[\s\-().]/g, '');
}

export async function sendOtpSms(params: {
  to: string;
  code: string;
  workspaceName: string;
  expirySeconds: number;
  idempotencyKey?: string | null;
}): Promise<{ id: string }> {
  const apiKey = requireEnv('TEXTBEE_API_KEY');
  const minutes = Math.max(1, Math.round(params.expirySeconds / 60));
  const recipient = normalizePhoneNumber(params.to);

  // GSM-7 safe text (keeps OTP within a single SMS segment)
  let message = `${params.workspaceName}: Your verification code is ${params.code}. Expires in ${minutes} min.`;

  // Append WebOTP autofill line on HTTPS deployments
  try {
    const parsedUrl = new URL(getAppUrl());
    if (parsedUrl.protocol === 'https:' && parsedUrl.hostname !== 'localhost') {
      message += `\n\n@${parsedUrl.hostname} #${params.code}`;
    }
  } catch {
    // Ignore invalid app URL
  }

  const payload: {
    recipients: string[];
    message: string;
    simSlot?: number;
  } = {
    recipients: [recipient],
    message,
  };

  const simSlotRaw = process.env.TEXTBEE_SIM_SLOT?.trim();
  if (simSlotRaw !== undefined && simSlotRaw !== '') {
    const slot = Number(simSlotRaw);
    if (Number.isInteger(slot) && slot >= 0 && slot <= 7) {
      payload.simSlot = slot;
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
  };
  if (params.idempotencyKey) {
    headers['Idempotency-Key'] = params.idempotencyKey.slice(0, 255);
  }

  const response = await fetch(TEXTBEE_SEND_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const json = (await response.json().catch(() => null)) as {
    data?: { smsBatchId?: string };
    error?: string;
    message?: string;
  } | null;

  if (!response.ok) {
    throw new Error(
      json?.error || json?.message || `TextBee SMS request failed (HTTP ${response.status})`
    );
  }

  return { id: json?.data?.smsBatchId ?? 'queued' };
}
