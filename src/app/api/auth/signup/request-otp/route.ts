import { NextResponse } from 'next/server';
import { hashPassword } from '@/lib/auth';
import { query } from '@/lib/db';
import { sendRegistrationOtpEmail } from '@/lib/email';
import { generateOtpCode, generateOtpSalt, hashOtpCode } from '@/lib/otp';
import { checkSignupRateLimit } from '@/lib/ratelimit';
import { getClientIp, jsonError } from '@/lib/utils';
import { signupSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const REGISTRATION_OTP_EXPIRY_SECONDS = 600;
const REGISTRATION_NAMESPACE = 'registration';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    try {
      const limit = await checkSignupRateLimit(ip);
      if (!limit.allowed) {
        return jsonError('Too many registration attempts. Please try again in 15 minutes.', 429);
      }
    } catch {
      // Allow signup OTP even if Redis is temporarily unreachable in dev
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON payload', 400);
    }

    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const { name, email, password } = parsed.data;

    const existing = await query<{ id: string }>('SELECT id FROM users WHERE email = $1 LIMIT 1', [
      email,
    ]);
    if (existing.rows[0]) {
      return jsonError('An account with this email already exists', 409);
    }

    const passwordHash = await hashPassword(password);
    const code = generateOtpCode(6, 'numeric');
    const salt = generateOtpSalt();
    const codeHash = hashOtpCode(code, REGISTRATION_NAMESPACE, salt);
    const expiresAt = new Date(Date.now() + REGISTRATION_OTP_EXPIRY_SECONDS * 1000);

    await query(
      `INSERT INTO registration_otps (
         email, name, password_hash, code_hash, code_salt, attempts, max_attempts, expires_at, last_sent_at
       )
       VALUES ($1, $2, $3, $4, $5, 0, 5, $6, NOW())
       ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name,
           password_hash = EXCLUDED.password_hash,
           code_hash = EXCLUDED.code_hash,
           code_salt = EXCLUDED.code_salt,
           attempts = 0,
           expires_at = EXCLUDED.expires_at,
           last_sent_at = NOW()`,
      [email, name, passwordHash, codeHash, salt, expiresAt.toISOString()]
    );

    try {
      await sendRegistrationOtpEmail({
        to: email,
        name,
        code,
        expirySeconds: REGISTRATION_OTP_EXPIRY_SECONDS,
      });
    } catch (mailErr) {
      await query('DELETE FROM registration_otps WHERE email = $1', [email]).catch(() => undefined);
      const message =
        mailErr instanceof Error
          ? mailErr.message
          : 'Unable to send verification code email. Check GMAIL_USER and GMAIL_APP_PASSWORD.';
      return jsonError(message, 502);
    }

    return NextResponse.json(
      {
        success: true,
        requires_otp: true,
        email,
        expires_in: REGISTRATION_OTP_EXPIRY_SECONDS,
        cooldown: 30,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to send registration code';
    return jsonError(message, 500);
  }
}
