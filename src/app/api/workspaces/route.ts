import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, withTransaction } from '@/lib/db';
import { jsonError, slugify } from '@/lib/utils';
import { createWorkspaceSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const result = await query<{
      id: string;
      name: string;
      slug: string;
      role: string;
      otp_length: number;
      otp_expiry_seconds: number;
      otp_type: string;
      created_at: string;
      monthly_otps: string;
      active_keys: string;
    }>(
      `SELECT
         w.id, w.name, w.slug, wm.role,
         w.otp_length, w.otp_expiry_seconds, w.otp_type, w.created_at,
         (SELECT COUNT(*)::text FROM otp_requests o WHERE o.workspace_id = w.id AND o.created_at >= date_trunc('month', NOW())) AS monthly_otps,
         (SELECT COUNT(*)::text FROM api_keys k WHERE k.workspace_id = w.id AND k.revoked = FALSE) AS active_keys
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE wm.user_id = $1
       ORDER BY w.created_at ASC`,
      [user.id]
    );

    return NextResponse.json({
      success: true,
      workspaces: result.rows.map((r) => ({
        ...r,
        monthly_otps: parseInt(r.monthly_otps, 10),
        active_keys: parseInt(r.active_keys, 10),
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load workspaces';
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = createWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Validation failed', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const baseSlug = slugify(parsed.data.name) || 'workspace';
    const suffix = crypto.randomBytes(3).toString('hex');
    const slug = `${baseSlug}-${suffix}`;

    const workspace = await withTransaction(async (client) => {
      const wsResult = await client.query<{
        id: string;
        name: string;
        slug: string;
        otp_length: number;
        otp_expiry_seconds: number;
        otp_type: string;
        created_at: string;
      }>(
        `INSERT INTO workspaces (name, slug, owner_id, otp_length, otp_expiry_seconds, otp_type)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, name, slug, otp_length, otp_expiry_seconds, otp_type, created_at`,
        [
          parsed.data.name,
          slug,
          user.id,
          parsed.data.otp_length ?? 6,
          parsed.data.otp_expiry_seconds ?? 300,
          parsed.data.otp_type ?? 'numeric',
        ]
      );
      const created = wsResult.rows[0];

      await client.query(
        `INSERT INTO workspace_members (workspace_id, user_id, invited_email, role)
         VALUES ($1, $2, $3, 'owner')`,
        [created.id, user.id, user.email]
      );

      await client.query(
        `INSERT INTO activity_logs (workspace_id, action, metadata)
         VALUES ($1, 'workspace.created', $2::jsonb)`,
        [created.id, JSON.stringify({ created_by: user.email })]
      );

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        workspace: { ...workspace, role: 'owner', monthly_otps: 0, active_keys: 0 },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create workspace';
    return jsonError(message, 500);
  }
}
