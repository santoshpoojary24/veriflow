import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  DEFAULT_EMAIL_TEMPLATE,
  mergeEmailTemplate,
  type EmailTemplateConfig,
} from '@/lib/email-template';
import { jsonError } from '@/lib/utils';
import { saveEmailTemplateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspace_id');
    if (!workspaceId) return jsonError('workspace_id is required', 400);

    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const result = await query<EmailTemplateConfig & { updated_at: string }>(
      `SELECT preset_id, sender_name, subject, logo_url, badge_text, headline,
              body_text, footer_text, accent_color, background_color, card_color,
              text_color, code_bg_color, code_text_color, border_radius,
              show_expiry_badge, show_security_tip, updated_at
       FROM email_templates
       WHERE workspace_id = $1
       LIMIT 1`,
      [workspaceId]
    );

    const row = result.rows[0];
    return NextResponse.json({
      success: true,
      customized: Boolean(row),
      updated_at: row?.updated_at ?? null,
      template: row ? mergeEmailTemplate(row) : { ...DEFAULT_EMAIL_TEMPLATE },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to load email template';
    return jsonError(message, 500);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = saveEmailTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Invalid email template settings', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const { workspace_id: workspaceId, template } = parsed.data;
    const access = await requireWorkspaceAccess(user.id, workspaceId, [
      'owner',
      'admin',
      'developer',
    ]);
    if (!access) return jsonError('Insufficient workspace permissions', 403);

    const merged = mergeEmailTemplate(template);

    const saved = await query<EmailTemplateConfig & { updated_at: string }>(
      `INSERT INTO email_templates (
         workspace_id, preset_id, sender_name, subject, logo_url, badge_text,
         headline, body_text, footer_text, accent_color, background_color,
         card_color, text_color, code_bg_color, code_text_color, border_radius,
         show_expiry_badge, show_security_tip, updated_at
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW())
       ON CONFLICT (workspace_id) DO UPDATE SET
         preset_id = EXCLUDED.preset_id,
         sender_name = EXCLUDED.sender_name,
         subject = EXCLUDED.subject,
         logo_url = EXCLUDED.logo_url,
         badge_text = EXCLUDED.badge_text,
         headline = EXCLUDED.headline,
         body_text = EXCLUDED.body_text,
         footer_text = EXCLUDED.footer_text,
         accent_color = EXCLUDED.accent_color,
         background_color = EXCLUDED.background_color,
         card_color = EXCLUDED.card_color,
         text_color = EXCLUDED.text_color,
         code_bg_color = EXCLUDED.code_bg_color,
         code_text_color = EXCLUDED.code_text_color,
         border_radius = EXCLUDED.border_radius,
         show_expiry_badge = EXCLUDED.show_expiry_badge,
         show_security_tip = EXCLUDED.show_security_tip,
         updated_at = NOW()
       RETURNING preset_id, sender_name, subject, logo_url, badge_text, headline,
                 body_text, footer_text, accent_color, background_color, card_color,
                 text_color, code_bg_color, code_text_color, border_radius,
                 show_expiry_badge, show_security_tip, updated_at`,
      [
        workspaceId,
        merged.preset_id,
        merged.sender_name,
        merged.subject,
        merged.logo_url,
        merged.badge_text,
        merged.headline,
        merged.body_text,
        merged.footer_text,
        merged.accent_color,
        merged.background_color,
        merged.card_color,
        merged.text_color,
        merged.code_bg_color,
        merged.code_text_color,
        merged.border_radius,
        merged.show_expiry_badge,
        merged.show_security_tip,
      ]
    );

    await query(
      `INSERT INTO activity_logs (workspace_id, action, metadata)
       VALUES ($1, 'template.updated', $2::jsonb)`,
      [workspaceId, JSON.stringify({ preset_id: merged.preset_id, updated_by: user.email })]
    );

    return NextResponse.json({
      success: true,
      updated_at: saved.rows[0].updated_at,
      template: mergeEmailTemplate(saved.rows[0]),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to save email template';
    return jsonError(message, 500);
  }
}
