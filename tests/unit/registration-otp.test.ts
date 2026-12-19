import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { generateOtpCode, generateOtpSalt, hashOtpCode, verifyOtpHash } from '@/lib/otp';
import {
  signupResendOtpSchema,
  signupSchema,
  signupVerifyOtpSchema,
} from '@/lib/validation';

describe('Registration OTP Verification Flow', () => {
  it('validates registration OTP verification and resend payloads', () => {
    expect(
      signupSchema.safeParse({
        name: 'Alex Rivera',
        email: 'Alex@Example.com',
        password: 'StrongPassword1!',
      }).success
    ).toBe(true);

    const parsedVerify = signupVerifyOtpSchema.safeParse({
      email: 'ALEX@EXAMPLE.COM',
      code: '482910',
    });
    expect(parsedVerify.success).toBe(true);
    if (parsedVerify.success) {
      expect(parsedVerify.data.email).toBe('alex@example.com');
    }

    expect(
      signupVerifyOtpSchema.safeParse({
        email: 'alex@example.com',
        code: '123',
      }).success
    ).toBe(false);

    expect(
      signupResendOtpSchema.safeParse({
        email: 'alex@example.com',
      }).success
    ).toBe(true);
  });

  it('hashes and verifies 6-digit registration OTPs under registration namespace', () => {
    const secret = crypto.randomBytes(32).toString('hex');
    const code = generateOtpCode(6, 'numeric');
    const salt = generateOtpSalt();
    const hash = hashOtpCode(code, 'registration', salt, secret);

    expect(verifyOtpHash(code, hash, 'registration', salt, secret)).toBe(true);
    expect(verifyOtpHash(code, hash, 'other-workspace', salt, secret)).toBe(false);
  });
});
