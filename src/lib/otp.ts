import crypto from 'crypto';
import { requireEnv } from './env';

export type OtpType = 'numeric' | 'alphanumeric';

const ALPHANUMERIC_CHARSET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateOtpCode(length = 6, type: OtpType = 'numeric'): string {
  if (!Number.isInteger(length) || length < 4 || length > 8) {
    throw new Error('OTP length must be an integer between 4 and 8');
  }

  let code = '';
  if (type === 'numeric') {
    for (let i = 0; i < length; i++) {
      code += crypto.randomInt(0, 10).toString();
    }
    return code;
  }

  for (let i = 0; i < length; i++) {
    const idx = crypto.randomInt(0, ALPHANUMERIC_CHARSET.length);
    code += ALPHANUMERIC_CHARSET[idx];
  }
  return code;
}

export function generateOtpSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function hashOtpCode(
  code: string,
  workspaceId: string,
  salt: string,
  secretOverride?: string
): string {
  const secret = secretOverride ?? requireEnv('OTP_SALT_SECRET');
  const normalized = code.trim().toUpperCase();
  return crypto
    .createHash('sha256')
    .update(`${secret}:${workspaceId}:${salt}:${normalized}`)
    .digest('hex');
}

export function verifyOtpHash(
  submittedCode: string,
  storedHash: string,
  workspaceId: string,
  salt: string,
  secretOverride?: string
): boolean {
  const candidateHash = hashOtpCode(submittedCode, workspaceId, salt, secretOverride);
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidateBuf.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

export function maskRecipient(recipient: string): string {
  const atIndex = recipient.indexOf('@');
  if (atIndex > 0) {
    const local = recipient.slice(0, atIndex);
    const domain = recipient.slice(atIndex + 1);
    if (local.length <= 2) {
      return `${local[0] ?? '*'}***@${domain}`;
    }
    return `${local[0]}***${local[local.length - 1]}@${domain}`;
  }

  const clean = recipient.trim();
  if (clean.length <= 4) return '****';
  const prefix = clean.startsWith('+') ? clean.slice(0, 3) : '';
  const tail = clean.slice(-4);
  return `${prefix}******${tail}`;
}
