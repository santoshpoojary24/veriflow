import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return jsonError('Unauthorized', 401);
    }

    const workspaces = await query<{
      id: string;
      name: string;
      slug: string;
      role: string;
      otp_length: number;
      otp_expiry_seconds: number;
      otp_type: string;
      created_at: string;
    }>(
      `SELECT w.id, w.name, w.slug, wm.role, w.otp_length, w.otp_expiry_seconds, w.otp_type, w.created_at
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE wm.user_id = $1
       ORDER BY w.created_at ASC`,
      [user.id]
    );

    return NextResponse.json({
      success: true,
      user,
      workspaces: workspaces.rows,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to load session';
    return jsonError(message, 500);
  }
}
