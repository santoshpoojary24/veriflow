import { NextResponse } from 'next/server';
import { setSessionCookies } from '@/lib/auth';
import { query, withTransaction } from '@/lib/db';
import { verifyOtpHash } from '@/lib/otp';
import { jsonError } from '@/lib/utils';
import { signupVerifyOtpSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const REGISTRATION_NAMESPACE = 'registration';

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON payload', 400);
    }

    const parsed = signupVerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Enter a valid email and 6-digit code', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const { email, code } = parsed.data;

    const lookup = await query<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
      code_hash: string;
      code_salt: string;
      attempts: number;
      max_attempts: number;
      expires_at: string;
    }>(
      `SELECT id, email, name, password_hash, code_hash, code_salt, attempts, max_attempts, expires_at
       FROM registration_otps
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    const record = lookup.rows[0];
    if (!record) {
      return jsonError('No pending verification found. Please request a new code.', 404);
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await query('DELETE FROM registration_otps WHERE id = $1', [record.id]);
      return jsonError('Verification code expired. Please request a new code.', 400);
    }

    if (record.attempts >= record.max_attempts) {
      await query('DELETE FROM registration_otps WHERE id = $1', [record.id]);
      return jsonError('Too many invalid attempts. Please restart registration.', 400);
    }

    const valid = verifyOtpHash(code, record.code_hash, REGISTRATION_NAMESPACE, record.code_salt);
    if (!valid) {
      const nextAttempts = record.attempts + 1;
      const remaining = Math.max(0, record.max_attempts - nextAttempts);
      if (remaining === 0) {
        await query('DELETE FROM registration_otps WHERE id = $1', [record.id]);
        return jsonError('Maximum attempts reached. Please restart registration.', 400, {
          attempts_remaining: 0,
        });
      }
      await query('UPDATE registration_otps SET attempts = $2 WHERE id = $1', [
        record.id,
        nextAttempts,
      ]);
      return jsonError('Invalid verification code', 400, {
        attempts_remaining: remaining,
      });
    }

    const existing = await query<{ id: string }>('SELECT id FROM users WHERE email = $1 LIMIT 1', [
      email,
    ]);
    if (existing.rows[0]) {
      await query('DELETE FROM registration_otps WHERE id = $1', [record.id]);
      return jsonError('An account with this email already exists', 409);
    }

    const user = await withTransaction(async (client) => {
      const inserted = await client.query<{
        id: string;
        email: string;
        name: string;
        email_verified: boolean;
      }>(
        `INSERT INTO users (email, password_hash, auth_provider, name, email_verified)
         VALUES ($1, $2, 'email', $3, TRUE)
         RETURNING id, email, name, email_verified`,
        [record.email, record.password_hash, record.name]
      );
      const createdUser = inserted.rows[0];

      await client.query(
        `UPDATE workspace_members
         SET user_id = $1
         WHERE invited_email = $2 AND user_id IS NULL`,
        [createdUser.id, record.email]
      );

      await client.query('DELETE FROM registration_otps WHERE id = $1', [record.id]);

      return createdUser;
    });

    await setSessionCookies(user.id, user.email);

    return NextResponse.json(
      {
        success: true,
        verified: true,
        user,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to verify registration code';
    return jsonError(message, 500);
  }
}
