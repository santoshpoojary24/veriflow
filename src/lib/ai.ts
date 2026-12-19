import { requireEnv, getAppUrl } from './env';

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function buildSystemPrompt(context: {
  workspaceName?: string;
  workspaceSlug?: string;
  otpLength?: number;
  otpExpiry?: number;
  otpType?: string;
  currentPage?: string;
}): string {
  const appUrl = getAppUrl();
  return [
    'You are the VeriFlow developer assistant powered by Gemini. Give concise, accurate, copy-paste-ready engineering guidance.',
    'Never invent fake API keys or fake secrets—always use placeholders like process.env.VERIFLOW_API_KEY.',
    `Base API URL: ${appUrl}/api/v1`,
    'Authentication: Authorization: Bearer <API_KEY>',
    'Endpoints:',
    '- POST /api/v1/otp/generate { recipient, channel: "email" | "sms", length?: 4-8, expiry?: 30-600, type?: "numeric"|"alphanumeric", idempotency_key? } -> { success, otp_id, expires_in, status }',
    '- POST /api/v1/otp/verify { otp_id | recipient, code } -> { success, verified } (400 invalid_code with attempts_remaining, max 5 attempts)',
    '- POST /api/v1/otp/resend { otp_id } -> enforces 30s cooldown',
    '- GET /api/v1/otp/status/:otp_id -> { success, status, created_at, verified_at }',
    'Email Templates: Workspaces can customize the Gmail OTP email layout, subject, colors, and branding at /dashboard/templates.',
    `Client SDK script: ${appUrl}/sdk/veriflow.js (VeriFlowOTP class with autoDetect, webOTP, mount, onComplete, onError, onResend).`,
    'Rate limits: 5 OTPs/recipient/hour, 100 OTPs/API key/hour. Webhooks signed with X-VeriFlow-Signature: sha256=HMAC_SHA256(body, secret).',
    context.workspaceName
      ? `Active workspace: ${context.workspaceName} (slug: ${context.workspaceSlug ?? 'n/a'}, defaults: ${context.otpLength ?? 6} ${context.otpType ?? 'numeric'} chars, ${context.otpExpiry ?? 300}s expiry).`
      : 'No active workspace selected yet.',
    context.currentPage ? `User is currently viewing: ${context.currentPage}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatGeminiContents(messages: AiChatMessage[]): Array<{
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}> {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
}

export async function createGeminiChatStream(params: {
  messages: AiChatMessage[];
  systemPrompt: string;
}): Promise<ReadableStream<Uint8Array>> {
  const apiKey = requireEnv('GEMINI_API_KEY');
  const model = (process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL).replace(
    /[^a-zA-Z0-9._-]/g,
    ''
  );

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents: formatGeminiContents(params.messages),
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 1200,
      },
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => 'Gemini request failed');
    throw new Error(`Gemini API error (${upstream.status}): ${errText}`);
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = '';
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            try {
              const parsed = JSON.parse(payload) as {
                candidates?: Array<{
                  content?: {
                    parts?: Array<{ text?: string }>;
                  };
                }>;
              };
              const parts = parsed.candidates?.[0]?.content?.parts ?? [];
              for (const part of parts) {
                if (part.text) {
                  controller.enqueue(encoder.encode(part.text));
                }
              }
            } catch {
              // Ignore malformed partial SSE chunks
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
    cancel() {
      void reader.cancel();
    },
  });
}
