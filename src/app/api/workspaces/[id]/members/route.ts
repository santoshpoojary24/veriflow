import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { sendWorkspaceInviteEmail } from '@/lib/email';
import { getAppUrl } from '@/lib/env';
import { jsonError } from '@/lib/utils';
import { inviteMemberSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id);
    if (!access) return jsonError('Forbidden', 403);

    const result = await query<{
      id: string;
      user_id: string | null;
      email: string;
      name: string | null;
      role: string;
      created_at: string;
    }>(
      `SELECT
         wm.id,
         wm.user_id,
         COALESCE(u.email, wm.invited_email) AS email,
         u.name,
         wm.role,
         wm.created_at
       FROM workspace_members wm
       LEFT JOIN users u ON u.id = wm.user_id
       WHERE wm.workspace_id = $1
       ORDER BY wm.created_at ASC`,
      [context.params.id]
    );

    return NextResponse.json({ success: true, members: result.rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load members';
    return jsonError(message, 500);
  }
}

export async function POST(request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id, ['owner', 'admin']);
    if (!access) return jsonError('Only owners or admins can invite members', 403);

    const body = await request.json().catch(() => null);
    const parsed = inviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Invalid member invitation', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const wsRes = await query<{ name: string }>('SELECT name FROM workspaces WHERE id = $1 LIMIT 1', [
      context.params.id,
    ]);
    const workspaceName = wsRes.rows[0]?.name ?? 'VeriFlow Workspace';

    const existingUser = await query<{ id: string }>('SELECT id FROM users WHERE email = $1 LIMIT 1', [
      parsed.data.email,
    ]);
    const targetUserId = existingUser.rows[0]?.id ?? null;

    const existingMember = await query<{ id: string }>(
      `SELECT id FROM workspace_members
       WHERE workspace_id = $1 AND (user_id = $2 OR invited_email = $3)
       LIMIT 1`,
      [context.params.id, targetUserId, parsed.data.email]
    );
    if (existingMember.rows[0]) {
      return jsonError('This user is already a member or has been invited', 409);
    }

    const inserted = await query(
      `INSERT INTO workspace_members (workspace_id, user_id, invited_email, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, invited_email AS email, role, created_at`,
      [context.params.id, targetUserId, parsed.data.email, parsed.data.role]
    );

    try {
      await sendWorkspaceInviteEmail({
        to: parsed.data.email,
        workspaceName,
        inviterName: user.name || user.email,
        role: parsed.data.role,
        signupUrl: `${getAppUrl()}/${targetUserId ? 'login' : 'signup'}`,
      });
    } catch {
      // Member record is saved even if email delivery fails
    }

    return NextResponse.json({ success: true, member: inserted.rows[0] }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to invite member';
    return jsonError(message, 500);
  }
}

export async function DELETE(request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id, ['owner', 'admin']);
    if (!access) return jsonError('Only owners or admins can remove members', 403);

    const memberId = new URL(request.url).searchParams.get('member_id');
    if (!memberId) return jsonError('member_id is required', 400);

    const target = await query<{ role: string }>(
      'SELECT role FROM workspace_members WHERE id = $1 AND workspace_id = $2 LIMIT 1',
      [memberId, context.params.id]
    );
    if (!target.rows[0]) return jsonError('Member not found', 404);
    if (target.rows[0].role === 'owner') {
      return jsonError('Cannot remove the workspace owner', 400);
    }

    await query('DELETE FROM workspace_members WHERE id = $1 AND workspace_id = $2', [
      memberId,
      context.params.id,
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove member';
    return jsonError(message, 500);
  }
}
