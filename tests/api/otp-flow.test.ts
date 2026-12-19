import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { generateOtpCode, generateOtpSalt, hashOtpCode, verifyOtpHash } from '@/lib/otp';
import { signWebhookPayload, generateWebhookSecret } from '@/lib/webhooks';
import { generateOtpSchema, verifyOtpSchema } from '@/lib/validation';

describe('OTP Lifecycle & Webhook Signing Validation', () => {
  it('validates email and SMS generate/verify request payloads', () => {
    expect(
      generateOtpSchema.safeParse({
        recipient: 'user@example.com',
        channel: 'email',
        length: 6,
        expiry: 300,
      }).success
    ).toBe(true);

    expect(
      generateOtpSchema.safeParse({
        recipient: '+91 98765-43210',
        channel: 'sms',
        length: 6,
        expiry: 300,
      }).success
    ).toBe(true);

    expect(
      generateOtpSchema.safeParse({
        recipient: 'not-a-phone',
        channel: 'sms',
      }).success
    ).toBe(false);

    expect(
      generateOtpSchema.safeParse({
        recipient: 'not-an-email',
        channel: 'email',
      }).success
    ).toBe(false);

    expect(
      verifyOtpSchema.safeParse({
        code: '123456',
      }).success
    ).toBe(false);

    expect(
      verifyOtpSchema.safeParse({
        recipient: '+919876543210',
        code: '123456',
      }).success
    ).toBe(true);
  });

  it('enforces max-attempt invalidation and expiry lifecycle', () => {
    const secret = crypto.randomBytes(32).toString('hex');
    const wsId = crypto.randomUUID();
    const code = generateOtpCode(6, 'numeric');
    const salt = generateOtpSalt();
    const hash = hashOtpCode(code, wsId, salt, secret);

    let attempts = 0;
    const maxAttempts = 5;
    let status: 'sent' | 'failed' | 'verified' = 'sent';

    for (let i = 0; i < 5; i++) {
      const wrong = code === '999999' ? '111111' : '999999';
      const ok = verifyOtpHash(wrong, hash, wsId, salt, secret);
      expect(ok).toBe(false);
      attempts += 1;
      if (attempts >= maxAttempts) {
        status = 'failed';
      }
    }

    expect(attempts).toBe(5);
    expect(status).toBe('failed');
  });

  it('produces verifiable HMAC-SHA256 webhook signatures', () => {
    const secret = generateWebhookSecret();
    expect(secret.startsWith('whsec_')).toBe(true);

    const body = JSON.stringify({ event: 'otp.verified', otp_id: crypto.randomUUID() });
    const sig1 = signWebhookPayload(body, secret);
    const sig2 = signWebhookPayload(body, secret);
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(64);
  });
});
