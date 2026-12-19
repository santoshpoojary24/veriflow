import { NextResponse } from 'next/server';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { sendOtpEmail } from '@/lib/email';
import { mergeEmailTemplate, type EmailTemplateConfig } from '@/lib/email-template';
import { jsonError } from '@/lib/utils';
import { testEmailTemplateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = testEmailTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Invalid test email request', 400, {
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const { workspace_id: workspaceId, to, template } = parsed.data;
    const access = await requireWorkspaceAccess(user.id, workspaceId);
    if (!access) return jsonError('Forbidden', 403);

    const ws = await query<{ name: string; otp_expiry_seconds: number }>(
      'SELECT name, otp_expiry_seconds FROM workspaces WHERE id = $1 LIMIT 1',
      [workspaceId]
    );
    if (!ws.rows[0]) return jsonError('Workspace not found', 404);

    let effectiveTemplate: Partial<EmailTemplateConfig> | null = template ?? null;
    if (!effectiveTemplate) {
      const saved = await query<EmailTemplateConfig>(
        `SELECT preset_id, sender_name, subject, logo_url, badge_text, headline,
                body_text, footer_text, accent_color, background_color, card_color,
                text_color, code_bg_color, code_text_color, border_radius,
                show_expiry_badge, show_security_tip
         FROM email_templates
         WHERE workspace_id = $1
         LIMIT 1`,
        [workspaceId]
      );
      effectiveTemplate = saved.rows[0] ?? null;
    }

    const delivery = await sendOtpEmail({
      to,
      code: '482910',
      workspaceName: ws.rows[0].name,
      expirySeconds: ws.rows[0].otp_expiry_seconds,
      template: mergeEmailTemplate(effectiveTemplate),
    });

    return NextResponse.json({
      success: true,
      message_id: delivery.id,
      to,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to send test email';
    return jsonError(message, 502);
  }
}
