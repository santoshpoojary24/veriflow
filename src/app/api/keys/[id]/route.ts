import { NextResponse } from 'next/server';
import { generateApiKey, type ApiKeyMode } from '@/lib/apikey';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query, withTransaction } from '@/lib/db';
import { jsonError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const lookup = await query<{ workspace_id: string; key_prefix: string }>(
      'SELECT workspace_id, key_prefix FROM api_keys WHERE id = $1 LIMIT 1',
      [context.params.id]
    );
    const keyRow = lookup.rows[0];
    if (!keyRow) return jsonError('API key not found', 404);

    const access = await requireWorkspaceAccess(user.id, keyRow.workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    await query('UPDATE api_keys SET revoked = TRUE WHERE id = $1', [context.params.id]);
    await query(
      `INSERT INTO activity_logs (workspace_id, action, metadata)
       VALUES ($1, 'api_key.revoked', $2::jsonb)`,
      [keyRow.workspace_id, JSON.stringify({ prefix: keyRow.key_prefix })]
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to revoke key';
    return jsonError(message, 500);
  }
}

export async function PATCH(_request: Request, context: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const lookup = await query<{
      workspace_id: string;
      label: string;
      mode: ApiKeyMode;
      scopes: string[];
      ip_whitelist: string[];
      revoked: boolean;
    }>(
      `SELECT workspace_id, label, mode, scopes, ip_whitelist, revoked
       FROM api_keys WHERE id = $1 LIMIT 1`,
      [context.params.id]
    );

    const oldKey = lookup.rows[0];
    if (!oldKey) return jsonError('API key not found', 404);
    if (oldKey.revoked) return jsonError('Cannot rotate a revoked API key', 400);

    const access = await requireWorkspaceAccess(user.id, oldKey.workspace_id, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Forbidden', 403);

    const generated = generateApiKey(oldKey.mode);

    const newKey = await withTransaction(async (client) => {
      await client.query('UPDATE api_keys SET revoked = TRUE WHERE id = $1', [context.params.id]);
      const inserted = await client.query(
        `INSERT INTO api_keys (workspace_id, label, key_hash, key_prefix, mode, scopes, ip_whitelist)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, workspace_id, label, key_prefix, mode, scopes, ip_whitelist, last_used_at, revoked, created_at`,
        [
          oldKey.workspace_id,
          oldKey.label,
          generated.keyHash,
          generated.keyPrefix,
          oldKey.mode,
          oldKey.scopes,
          oldKey.ip_whitelist,
        ]
      );
      await client.query(
        `INSERT INTO activity_logs (workspace_id, action, metadata)
         VALUES ($1, 'api_key.rotated', $2::jsonb)`,
        [oldKey.workspace_id, JSON.stringify({ label: oldKey.label, new_prefix: generated.keyPrefix })]
      );
      return inserted.rows[0];
    });

    return NextResponse.json({
      success: true,
      key: newKey,
      plaintext_key: generated.plaintext,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to rotate key';
    return jsonError(message, 500);
  }
}
