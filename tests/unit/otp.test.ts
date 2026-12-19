import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import {
  generateOtpCode,
  generateOtpSalt,
  hashOtpCode,
  maskRecipient,
  verifyOtpHash,
} from '@/lib/otp';

const runtimeSecret = crypto.randomBytes(32).toString('hex');
const workspaceId = crypto.randomUUID();

describe('OTP Engine', () => {
  it('generates numeric OTPs of configured length', () => {
    for (const len of [4, 6, 8]) {
      const code = generateOtpCode(len, 'numeric');
      expect(code).toHaveLength(len);
      expect(/^[0-9]+$/.test(code)).toBe(true);
    }
  });

  it('generates alphanumeric OTPs excluding ambiguous characters', () => {
    const code = generateOtpCode(8, 'alphanumeric');
    expect(code).toHaveLength(8);
    expect(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/.test(code)).toBe(true);
  });

  it('rejects out-of-range OTP lengths', () => {
    expect(() => generateOtpCode(3, 'numeric')).toThrow();
    expect(() => generateOtpCode(9, 'numeric')).toThrow();
  });

  it('verifies salted SHA-256 hashes in constant time', () => {
    const code = generateOtpCode(6, 'numeric');
    const salt = generateOtpSalt();
    const hash = hashOtpCode(code, workspaceId, salt, runtimeSecret);

    expect(hash).not.toContain(code);
    expect(hash).toHaveLength(64);
    expect(verifyOtpHash(code, hash, workspaceId, salt, runtimeSecret)).toBe(true);
    expect(verifyOtpHash('000000', hash, workspaceId, salt, runtimeSecret)).toBe(
      code === '000000'
    );
    expect(verifyOtpHash(code, hash, crypto.randomUUID(), salt, runtimeSecret)).toBe(false);
  });

  it('masks email addresses and phone numbers safely', () => {
    expect(maskRecipient('arjun@example.com')).toBe('a***n@example.com');
    expect(maskRecipient('ab@domain.io')).toBe('a***@domain.io');
    expect(maskRecipient('+919876543210')).toBe('+91******3210');
  });
});
