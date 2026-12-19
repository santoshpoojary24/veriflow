import { NextResponse } from 'next/server';
import { clearSessionCookies, getSessionUser, verifyPassword } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { deleteAccountSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Password or email confirmation is required', 400);
    }

    const row = await query<{ password_hash: string | null; email: string }>(
      'SELECT password_hash, email FROM users WHERE id = $1 LIMIT 1',
      [user.id]
    );
    const record = row.rows[0];
    if (!record) return jsonError('User not found', 404);

    if (record.password_hash) {
      if (!parsed.data.password) {
        return jsonError('Current password is required', 400);
      }
      const valid = await verifyPassword(parsed.data.password, record.password_hash);
      if (!valid) {
        return jsonError('Incorrect password', 403);
      }
    } else {
      if (parsed.data.confirm_email?.toLowerCase() !== record.email.toLowerCase()) {
        return jsonError('Enter your exact account email to confirm deletion', 403);
      }
    }

    await query('DELETE FROM users WHERE id = $1', [user.id]);
    clearSessionCookies();

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to delete account';
    return jsonError(message, 500);
  }
}
