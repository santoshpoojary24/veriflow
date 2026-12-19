import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSystemPrompt,
  createGeminiChatStream,
  formatGeminiContents,
} from '@/lib/ai';

describe('Gemini AI Engine', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('formats user and assistant turns for Gemini contents payload', () => {
    const contents = formatGeminiContents([
      { role: 'user', content: 'How do I send an OTP?' },
      { role: 'assistant', content: 'Call POST /api/v1/otp/generate' },
    ]);

    expect(contents).toEqual([
      { role: 'user', parts: [{ text: 'How do I send an OTP?' }] },
      { role: 'model', parts: [{ text: 'Call POST /api/v1/otp/generate' }] },
    ]);
  });

  it('includes workspace defaults and template docs in system prompt', () => {
    const prompt = buildSystemPrompt({
      workspaceName: 'Acme Auth',
      workspaceSlug: 'acme-auth',
      otpLength: 6,
      otpExpiry: 300,
      otpType: 'numeric',
      currentPage: '/dashboard/templates',
    });

    expect(prompt).toContain('Gemini');
    expect(prompt).toContain('Acme Auth');
    expect(prompt).toContain('/dashboard/templates');
  });

  it('streams text chunks from Gemini SSE responses', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-runtime-key';
    const encoder = new TextEncoder();
    const ssePayload = [
      'data: {"candidates":[{"content":{"parts":[{"text":"Hello "}]}}]}\n\n',
      'data: {"candidates":[{"content":{"parts":[{"text":"VeriFlow!"}]}}]}\n\n',
    ].join('');

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(ssePayload));
            controller.close();
          },
        }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      )
    ) as typeof fetch;

    const stream = await createGeminiChatStream({
      messages: [{ role: 'user', content: 'Hi' }],
      systemPrompt: 'Test prompt',
    });

    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let result = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      result += decoder.decode(value, { stream: true });
    }
    expect(result).toBe('Hello VeriFlow!');
  });
});
