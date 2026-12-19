import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { sendRegistrationOtpEmail } from '@/lib/email';
import { generateOtpCode, generateOtpSalt, hashOtpCode } from '@/lib/otp';
import { jsonError } from '@/lib/utils';
import { signupResendOtpSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const COOLDOWN_SECONDS = 30;
const REGISTRATION_OTP_EXPIRY_SECONDS = 600;
const REGISTRATION_NAMESPACE = 'registration';

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON payload', 400);
    }

    const parsed = signupResendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Enter a valid email address', 400);
    }

    const { email } = parsed.data;
    const lookup = await query<{
      id: string;
      name: string;
      last_sent_at: string;
    }>(
      `SELECT id, name, last_sent_at
       FROM registration_otps
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    const record = lookup.rows[0];
    if (!record) {
      return jsonError('No pending registration found. Please fill out the signup form again.', 404);
    }

    const elapsedSeconds = (Date.now() - new Date(record.last_sent_at).getTime()) / 1000;
    if (elapsedSeconds < COOLDOWN_SECONDS) {
      return jsonError('Please wait before requesting another code', 429, {
        retry_after_seconds: Math.ceil(COOLDOWN_SECONDS - elapsedSeconds),
      });
    }

    const code = generateOtpCode(6, 'numeric');
    const salt = generateOtpSalt();
    const codeHash = hashOtpCode(code, REGISTRATION_NAMESPACE, salt);
    const expiresAt = new Date(Date.now() + REGISTRATION_OTP_EXPIRY_SECONDS * 1000);

    await sendRegistrationOtpEmail({
      to: email,
      name: record.name,
      code,
      expirySeconds: REGISTRATION_OTP_EXPIRY_SECONDS,
    });

    await query(
      `UPDATE registration_otps
       SET code_hash = $2,
           code_salt = $3,
           attempts = 0,
           expires_at = $4,
           last_sent_at = NOW()
       WHERE id = $1`,
      [record.id, codeHash, salt, expiresAt.toISOString()]
    );

    return NextResponse.json({
      success: true,
      expires_in: REGISTRATION_OTP_EXPIRY_SECONDS,
      cooldown: COOLDOWN_SECONDS,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to resend verification code';
    return jsonError(message, 500);
  }
}
