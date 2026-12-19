import { NextResponse } from 'next/server';
import { hashOpaqueToken, hashPassword } from '@/lib/auth';
import { query, withTransaction } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { resetPasswordSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const tokenHash = hashOpaqueToken(parsed.data.token);
    const lookup = await query<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = $1 AND type = 'reset_password'
       LIMIT 1`,
      [tokenHash]
    );

    const record = lookup.rows[0];
    if (!record || record.used_at || new Date(record.expires_at).getTime() <= Date.now()) {
      return jsonError('This reset link is invalid or has expired.', 400);
    }

    const newHash = await hashPassword(parsed.data.password);
    await withTransaction(async (client) => {
      await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [
        record.user_id,
        newHash,
      ]);
      await client.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [record.id]);
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reset password';
    return jsonError(message, 500);
  }
}
