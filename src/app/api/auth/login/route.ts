import { NextResponse } from 'next/server';
import { setSessionCookies, verifyPassword } from '@/lib/auth';
import { query } from '@/lib/db';
import { checkLoginRateLimit } from '@/lib/ratelimit';
import { getClientIp, jsonError } from '@/lib/utils';
import { loginSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    try {
      const limit = await checkLoginRateLimit(ip);
      if (!limit.allowed) {
        return jsonError('Too many login attempts. Please wait 15 minutes and try again.', 429);
      }
    } catch {
      return jsonError('Rate limiter unavailable: verify Upstash Redis environment variables.', 503);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON payload', 400);
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Enter a valid email and password', 400);
    }

    const { email, password } = parsed.data;
    const result = await query<{
      id: string;
      email: string;
      name: string | null;
      password_hash: string | null;
      email_verified: boolean;
    }>(
      `SELECT id, email, name, password_hash, email_verified
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    const user = result.rows[0];
    if (!user) {
      return jsonError('Invalid email or password', 401);
    }

    if (!user.password_hash) {
      return jsonError(
        'This account was created with Google Sign-In. Please click "Continue with Google".',
        400
      );
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return jsonError('Invalid email or password', 401);
    }

    await setSessionCookies(user.id, user.email);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        email_verified: user.email_verified,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to sign in';
    return jsonError(message, 500);
  }
}
