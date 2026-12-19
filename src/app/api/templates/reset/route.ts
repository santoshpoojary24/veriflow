import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { DEFAULT_EMAIL_TEMPLATE } from '@/lib/email-template';
import { jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = (await request.json().catch(() => null)) as { workspace_id?: string } | null;
    const workspaceId = body?.workspace_id;
    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Insufficient workspace permissions', 403);

    await query('DELETE FROM email_templates WHERE workspace_id = $1', [workspaceId]);

    return NextResponse.json({
      success: true,
      template: { ...DEFAULT_EMAIL_TEMPLATE },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reset email template';
    return jsonError(message, 500);
  }
}
