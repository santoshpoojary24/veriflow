import crypto from 'crypto';
import { query } from './db';

export type WebhookEvent = 'otp.sent' | 'otp.verified' | 'otp.failed' | 'otp.expired';

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function isSafeWebhookUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (process.env.NODE_ENV === 'production') {
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        return false;
      }
    }
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function deliverWebhook(params: {
  webhookId: string;
  url: string;
  secret: string;
  event: WebhookEvent;
  data: Record<string, unknown>;
}): Promise<{ success: boolean; statusCode: number | null; attempts: number; error: string | null }> {
  const envelope = {
    id: crypto.randomUUID(),
    event: params.event,
    timestamp: new Date().toISOString(),
    data: params.data,
  };

  if (!isSafeWebhookUrl(params.url)) {
    await query(
      `INSERT INTO webhook_deliveries (webhook_id, event, payload, status_code, attempts, success, error)
       VALUES ($1, $2, $3::jsonb, NULL, 0, FALSE, $4)`,
      [params.webhookId, params.event, JSON.stringify(envelope), 'Blocked unsafe webhook URL']
    );
    return { success: false, statusCode: null, attempts: 0, error: 'Blocked unsafe webhook URL' };
  }

  const body = JSON.stringify(envelope);
  const signature = signWebhookPayload(body, params.secret);
  const maxAttempts = 3;

  let lastStatus: number | null = null;
  let lastError: string | null = null;
  let attempts = 0;

  for (let i = 1; i <= maxAttempts; i++) {
    attempts = i;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(params.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-VeriFlow-Event': params.event,
          'X-VeriFlow-Signature': `sha256=${signature}`,
          'X-VeriFlow-Timestamp': envelope.timestamp,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      lastStatus = res.status;

      if (res.ok) {
        await query(
          `INSERT INTO webhook_deliveries (webhook_id, event, payload, status_code, attempts, success, error)
           VALUES ($1, $2, $3::jsonb, $4, $5, TRUE, NULL)`,
          [params.webhookId, params.event, body, res.status, attempts]
        );
        return { success: true, statusCode: res.status, attempts, error: null };
      }

      lastError = `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
    }

    if (i < maxAttempts) {
      await sleep(1000 * Math.pow(2, i - 1));
    }
  }

  await query(
    `INSERT INTO webhook_deliveries (webhook_id, event, payload, status_code, attempts, success, error)
     VALUES ($1, $2, $3::jsonb, $4, $5, FALSE, $6)`,
    [params.webhookId, params.event, body, lastStatus, attempts, lastError]
  );

  return { success: false, statusCode: lastStatus, attempts, error: lastError };
}

export async function dispatchWorkspaceWebhooks(
  workspaceId: string,
  event: WebhookEvent,
  data: Record<string, unknown>
): Promise<void> {
  const result = await query<{ id: string; url: string; secret: string }>(
    `SELECT id, url, secret
     FROM webhooks
     WHERE workspace_id = $1 AND active = TRUE AND $2 = ANY(events)`,
    [workspaceId, event]
  );

  await Promise.allSettled(
    result.rows.map((wh) =>
      deliverWebhook({
        webhookId: wh.id,
        url: wh.url,
        secret: wh.secret,
        event,
        data,
      })
    )
  );
}
