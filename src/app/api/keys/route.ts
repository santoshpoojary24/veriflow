import { NextResponse } from 'next/server';
import { generateApiKey } from '@/lib/apikey';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { createApiKeySchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const workspaceId = new URL(request.url).searchParams.get('workspace_id');
    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const result = await query(
      `SELECT id, workspace_id, label, key_prefix, mode, scopes, ip_whitelist, last_used_at, revoked, created_at
       FROM api_keys
       WHERE workspace_id = $1
       ORDER BY created_at DESC`,
      [workspaceId]
    );

    return NextResponse.json({ success: true, keys: result.rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load API keys';
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = createApiKeySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const access = await requireWorkspaceAccess(user.id, parsed.data.workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Insufficient workspace permissions', 403);

    const generated = generateApiKey(parsed.data.mode);

    const inserted = await query(
      `INSERT INTO api_keys (workspace_id, label, key_hash, key_prefix, mode, scopes, ip_whitelist)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, workspace_id, label, key_prefix, mode, scopes, ip_whitelist, last_used_at, revoked, created_at`,
      [
        parsed.data.workspace_id,
        parsed.data.label,
        generated.keyHash,
        generated.keyPrefix,
        parsed.data.mode,
        parsed.data.scopes,
        parsed.data.ip_whitelist,
      ]
    );

    await query(
      `INSERT INTO activity_logs (workspace_id, action, metadata)
       VALUES ($1, 'api_key.created', $2::jsonb)`,
      [
        parsed.data.workspace_id,
        JSON.stringify({ label: parsed.data.label, prefix: generated.keyPrefix, mode: parsed.data.mode }),
      ]
    );

    return NextResponse.json(
      {
        success: true,
        key: inserted.rows[0],
        plaintext_key: generated.plaintext,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create API key';
    return jsonError(message, 500);
  }
}
