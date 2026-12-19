import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { hashPassword, signToken, verifyPassword, verifyToken } from '@/lib/auth';
import { passwordSchema } from '@/lib/validation';

const runtimeJwtSecret = crypto.randomBytes(48).toString('hex');

describe('Authentication Module', () => {
  it('enforces password policy (8+ chars, number, special char)', () => {
    expect(passwordSchema.safeParse('weakpass').success).toBe(false);
    expect(passwordSchema.safeParse('Weakpass1').success).toBe(false);
    expect(passwordSchema.safeParse('Strong!1').success).toBe(true);
  });

  it('hashes and verifies passwords with bcrypt', async () => {
    const plain = `Sec!${crypto.randomBytes(6).toString('hex')}9`;
    const hash = await hashPassword(plain);
    expect(hash).not.toBe(plain);
    expect(await verifyPassword(plain, hash)).toBe(true);
    expect(await verifyPassword('WrongPass!1', hash)).toBe(false);
  });

  it('signs and verifies access and refresh JWT tokens', async () => {
    const userId = crypto.randomUUID();
    const access = await signToken(userId, 'dev@example.com', 'access', runtimeJwtSecret);
    const decoded = await verifyToken(access, 'access', runtimeJwtSecret);

    expect(decoded?.sub).toBe(userId);
    expect(decoded?.email).toBe('dev@example.com');
    expect(decoded?.type).toBe('access');
    expect(await verifyToken(access, 'refresh', runtimeJwtSecret)).toBeNull();
  });
});
