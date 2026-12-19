import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { updateWorkspaceSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id);
    if (!access) return jsonError('Forbidden', 403);

    const res = await query(
      `SELECT id, name, slug, otp_length, otp_expiry_seconds, otp_type, created_at
       FROM workspaces WHERE id = $1 LIMIT 1`,
      [context.params.id]
    );
    if (!res.rows[0]) return jsonError('Workspace not found', 404);

    return NextResponse.json({
      success: true,
      workspace: { ...res.rows[0], role: access.role },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load workspace';
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id, ['owner', 'admin']);
    if (!access) return jsonError('Only workspace owners or admins can update settings', 403);

    const body = await request.json().catch(() => null);
    const parsed = updateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const updates: string[] = [];
    const params: unknown[] = [context.params.id];
    let idx = 2;

    if (parsed.data.name !== undefined) {
      updates.push(`name = $${idx++}`);
      params.push(parsed.data.name);
    }
    if (parsed.data.otp_length !== undefined) {
      updates.push(`otp_length = $${idx++}`);
      params.push(parsed.data.otp_length);
    }
    if (parsed.data.otp_expiry_seconds !== undefined) {
      updates.push(`otp_expiry_seconds = $${idx++}`);
      params.push(parsed.data.otp_expiry_seconds);
    }
    if (parsed.data.otp_type !== undefined) {
      updates.push(`otp_type = $${idx++}`);
      params.push(parsed.data.otp_type);
    }

    if (updates.length === 0) {
      return jsonError('No fields provided to update', 400);
    }

    const result = await query(
      `UPDATE workspaces SET ${updates.join(', ')}
       WHERE id = $1
       RETURNING id, name, slug, otp_length, otp_expiry_seconds, otp_type, created_at`,
      params
    );

    return NextResponse.json({
      success: true,
      workspace: { ...result.rows[0], role: access.role },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update workspace';
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const access = await requireWorkspaceAccess(user.id, context.params.id, ['owner']);
    if (!access) return jsonError('Only the workspace owner can delete a workspace', 403);

    await query('DELETE FROM workspaces WHERE id = $1', [context.params.id]);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete workspace';
    return jsonError(message, 500);
  }
}
