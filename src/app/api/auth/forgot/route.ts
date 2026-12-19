import { NextResponse } from 'next/server';
import { generateOpaqueToken } from '@/lib/auth';
import { query } from '@/lib/db';
import { sendPasswordResetEmail } from '@/lib/email';
import { getAppUrl } from '@/lib/env';
import { jsonError } from '@/lib/utils';
import { forgotPasswordSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Enter a valid email address', 400);
    }

    const result = await query<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE email = $1 LIMIT 1',
      [parsed.data.email]
    );

    const user = result.rows[0];
    if (user) {
      const token = generateOpaqueToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await query(
        `INSERT INTO auth_tokens (user_id, token_hash, type, expires_at)
         VALUES ($1, $2, 'reset_password', $3)`,
        [user.id, token.hash, expiresAt.toISOString()]
      );

      const resetUrl = `${getAppUrl()}/forgot-password?token=${token.raw}`;
      await sendPasswordResetEmail({ to: user.email, resetUrl });
    }

    return NextResponse.json({
      success: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to process reset request';
    return jsonError(message, 500);
  }
}
