export interface EmailTemplateConfig {
  preset_id: string;
  sender_name: string;
  subject: string;
  logo_url: string;
  badge_text: string;
  headline: string;
  body_text: string;
  footer_text: string;
  accent_color: string;
  background_color: string;
  card_color: string;
  text_color: string;
  code_bg_color: string;
  code_text_color: string;
  border_radius: number;
  show_expiry_badge: boolean;
  show_security_tip: boolean;
}

export interface EmailTemplatePreset {
  id: string;
  name: string;
  description: string;
  values: Omit<EmailTemplateConfig, 'preset_id'>;
}

export const DEFAULT_EMAIL_TEMPLATE: EmailTemplateConfig = {
  preset_id: 'obsidian-dark',
  sender_name: 'VeriFlow',
  subject: '{{code}} is your {{workspace}} verification code',
  logo_url: '',
  badge_text: '{{workspace}}',
  headline: 'Your verification code',
  body_text:
    'Enter the one-time code below to continue. This code expires in {{expiry_minutes}} minutes.',
  footer_text:
    'If you did not request this code, you can safely ignore this email. Never share your verification code with anyone.',
  accent_color: '#6366F1',
  background_color: '#0A0D14',
  card_color: '#111520',
  text_color: '#F1F5F9',
  code_bg_color: '#0A0D14',
  code_text_color: '#F8FAFC',
  border_radius: 12,
  show_expiry_badge: true,
  show_security_tip: true,
};

export const EMAIL_TEMPLATE_PRESETS: EmailTemplatePreset[] = [
  {
    id: 'obsidian-dark',
    name: 'Obsidian Dark',
    description: 'High-contrast developer dark card',
    values: {
      sender_name: DEFAULT_EMAIL_TEMPLATE.sender_name,
      subject: DEFAULT_EMAIL_TEMPLATE.subject,
      logo_url: '',
      badge_text: '{{workspace}}',
      headline: 'Your verification code',
      body_text:
        'Enter the one-time code below to continue. This code expires in {{expiry_minutes}} minutes.',
      footer_text: DEFAULT_EMAIL_TEMPLATE.footer_text,
      accent_color: '#6366F1',
      background_color: '#0A0D14',
      card_color: '#111520',
      text_color: '#F1F5F9',
      code_bg_color: '#0A0D14',
      code_text_color: '#F8FAFC',
      border_radius: 12,
      show_expiry_badge: true,
      show_security_tip: true,
    },
  },
  {
    id: 'clean-light',
    name: 'Clean Light',
    description: 'Crisp white card for Gmail light mode',
    values: {
      sender_name: 'VeriFlow',
      subject: '{{code}} is your {{workspace}} verification code',
      logo_url: '',
      badge_text: '{{workspace}}',
      headline: 'Confirm your sign-in',
      body_text:
        'Use the verification code below to finish signing in to {{workspace}}. It stays valid for {{expiry_minutes}} minutes.',
      footer_text:
        'Did not request this code? Someone may have entered your email by mistake. You can safely ignore this message.',
      accent_color: '#4F46E5',
      background_color: '#F1F5F9',
      card_color: '#FFFFFF',
      text_color: '#0F172A',
      code_bg_color: '#F8FAFC',
      code_text_color: '#0F172A',
      border_radius: 14,
      show_expiry_badge: true,
      show_security_tip: true,
    },
  },
  {
    id: 'emerald-trust',
    name: 'Emerald Trust',
    description: 'Security-focused slate & emerald accent',
    values: {
      sender_name: 'VeriFlow Security',
      subject: 'Security code: {{code}} ({{workspace}})',
      logo_url: '',
      badge_text: 'SECURITY VERIFICATION',
      headline: 'Verify your identity',
      body_text:
        'Enter this one-time security code in {{workspace}}. For your safety, it expires in {{expiry_minutes}} minutes.',
      footer_text:
        'Our team will never ask you for this code over chat, phone, or email.',
      accent_color: '#10B981',
      background_color: '#091114',
      card_color: '#0F1A1E',
      text_color: '#ECFDF5',
      code_bg_color: '#071012',
      code_text_color: '#34D399',
      border_radius: 16,
      show_expiry_badge: true,
      show_security_tip: true,
    },
  },
  {
    id: 'minimal-mono',
    name: 'Minimal Mono',
    description: 'Ultra-clean black & white monochrome',
    values: {
      sender_name: 'VeriFlow',
      subject: '{{workspace}} code: {{code}}',
      logo_url: '',
      badge_text: '{{workspace}}',
      headline: 'One-time login code',
      body_text:
        'Copy and paste the code below within {{expiry_minutes}} minutes to continue.',
      footer_text:
        'If you did not initiate this login, no further action is needed.',
      accent_color: '#18181B',
      background_color: '#FAFAFA',
      card_color: '#FFFFFF',
      text_color: '#18181B',
      code_bg_color: '#F4F4F5',
      code_text_color: '#09090B',
      border_radius: 6,
      show_expiry_badge: false,
      show_security_tip: true,
    },
  },
];

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function isSafeLogoUrl(url: string | undefined): boolean {
  if (!url || !url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function escapeEmailHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function interpolateTemplateVars(
  input: string,
  vars: { code: string; workspace: string; expiryMinutes: number }
): string {
  return input
    .replace(/\{\{\s*code\s*\}\}/gi, vars.code)
    .replace(/\{\{\s*workspace\s*\}\}/gi, vars.workspace)
    .replace(/\{\{\s*expiry_minutes\s*\}\}/gi, String(vars.expiryMinutes));
}

export function mergeEmailTemplate(
  partial?: Partial<EmailTemplateConfig> | null
): EmailTemplateConfig {
  if (!partial) return { ...DEFAULT_EMAIL_TEMPLATE };
  return {
    preset_id: partial.preset_id || DEFAULT_EMAIL_TEMPLATE.preset_id,
    sender_name: (partial.sender_name || DEFAULT_EMAIL_TEMPLATE.sender_name).trim().slice(0, 80),
    subject: (partial.subject || DEFAULT_EMAIL_TEMPLATE.subject).trim().slice(0, 160),
    logo_url:
      partial.logo_url && isSafeLogoUrl(partial.logo_url) ? partial.logo_url.trim() : '',
    badge_text: (partial.badge_text ?? DEFAULT_EMAIL_TEMPLATE.badge_text).trim().slice(0, 60),
    headline: (partial.headline || DEFAULT_EMAIL_TEMPLATE.headline).trim().slice(0, 120),
    body_text: (partial.body_text || DEFAULT_EMAIL_TEMPLATE.body_text).trim().slice(0, 800),
    footer_text: (partial.footer_text ?? DEFAULT_EMAIL_TEMPLATE.footer_text).trim().slice(0, 500),
    accent_color: sanitizeHexColor(partial.accent_color, DEFAULT_EMAIL_TEMPLATE.accent_color),
    background_color: sanitizeHexColor(
      partial.background_color,
      DEFAULT_EMAIL_TEMPLATE.background_color
    ),
    card_color: sanitizeHexColor(partial.card_color, DEFAULT_EMAIL_TEMPLATE.card_color),
    text_color: sanitizeHexColor(partial.text_color, DEFAULT_EMAIL_TEMPLATE.text_color),
    code_bg_color: sanitizeHexColor(partial.code_bg_color, DEFAULT_EMAIL_TEMPLATE.code_bg_color),
    code_text_color: sanitizeHexColor(
      partial.code_text_color,
      DEFAULT_EMAIL_TEMPLATE.code_text_color
    ),
    border_radius:
      typeof partial.border_radius === 'number' &&
      partial.border_radius >= 0 &&
      partial.border_radius <= 24
        ? Math.round(partial.border_radius)
        : DEFAULT_EMAIL_TEMPLATE.border_radius,
    show_expiry_badge:
      typeof partial.show_expiry_badge === 'boolean'
        ? partial.show_expiry_badge
        : DEFAULT_EMAIL_TEMPLATE.show_expiry_badge,
    show_security_tip:
      typeof partial.show_security_tip === 'boolean'
        ? partial.show_security_tip
        : DEFAULT_EMAIL_TEMPLATE.show_security_tip,
  };
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export function renderOtpEmailTemplate(
  rawTemplate: Partial<EmailTemplateConfig> | null | undefined,
  params: {
    code: string;
    workspaceName: string;
    expirySeconds: number;
  }
): {
  fromName: string;
  subject: string;
  html: string;
  text: string;
} {
  const tpl = mergeEmailTemplate(rawTemplate);
  const expiryMinutes = Math.max(1, Math.round(params.expirySeconds / 60));
  const vars = {
    code: params.code,
    workspace: params.workspaceName,
    expiryMinutes,
  };

  const fromName =
    interpolateTemplateVars(tpl.sender_name, vars).replace(/[\r\n<>"]/g, '') || 'VeriFlow';
  const subject = interpolateTemplateVars(tpl.subject, vars).replace(/[\r\n]/g, ' ');
  const badgeText = interpolateTemplateVars(tpl.badge_text, vars);
  const headline = interpolateTemplateVars(tpl.headline, vars);
  const bodyText = interpolateTemplateVars(tpl.body_text, vars);
  const footerText = interpolateTemplateVars(tpl.footer_text, vars);

  const cardIsLight = isLightHex(tpl.card_color);
  const borderColor = cardIsLight ? '#E2E8F0' : '#23293A';
  const mutedTextColor = cardIsLight ? '#475569' : '#94A3B8';
  const subtleTextColor = '#64748B';
  const codeRadius = Math.max(4, tpl.border_radius - 2);

  const safeBadge = escapeEmailHtml(badgeText);
  const safeHeadline = escapeEmailHtml(headline);
  const safeBody = escapeEmailHtml(bodyText).replace(/\n/g, '<br />');
  const safeFooter = escapeEmailHtml(footerText).replace(/\n/g, '<br />');
  const safeCode = escapeEmailHtml(params.code);
  const safeLogo = tpl.logo_url ? escapeEmailHtml(tpl.logo_url) : '';

  const logoBlock = safeLogo
    ? `<div style="margin:0 0 18px;"><img src="${safeLogo}" alt="${safeBadge}" height="32" style="display:block;height:32px;max-width:160px;object-fit:contain;border:0;" /></div>`
    : '';

  const badgeBlock = safeBadge
    ? `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${tpl.accent_color};">${safeBadge}</p>`
    : '';

  const expiryBadgeBlock = tpl.show_expiry_badge
    ? `<div style="margin:0 0 22px;"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${tpl.accent_color}1A;border:1px solid ${tpl.accent_color}40;color:${tpl.accent_color};font-size:12px;font-weight:600;">Expires in ${expiryMinutes} minute${expiryMinutes === 1 ? '' : 's'}</span></div>`
    : '';

  const securityBlock =
    tpl.show_security_tip && safeFooter
      ? `<div style="border-top:1px solid ${borderColor};padding-top:16px;margin-top:8px;"><p style="margin:0;font-size:12px;line-height:1.55;color:${subtleTextColor};">${safeFooter}</p></div>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background-color:${tpl.background_color};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${tpl.text_color};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${tpl.background_color};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background-color:${tpl.card_color};border:1px solid ${borderColor};border-radius:${tpl.border_radius}px;overflow:hidden;">
          <tr>
            <td style="height:4px;background-color:${tpl.accent_color};font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:32px 28px;">
              ${logoBlock}
              ${badgeBlock}
              <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;font-weight:700;color:${tpl.text_color};">${safeHeadline}</h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:${mutedTextColor};">${safeBody}</p>
              ${expiryBadgeBlock}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${tpl.code_bg_color};border:1px solid ${borderColor};border-radius:${codeRadius}px;margin-bottom:22px;">
                <tr>
                  <td align="center" style="padding:20px 16px;">
                    <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:0.3em;color:${tpl.code_text_color};">${safeCode}</span>
                  </td>
                </tr>
              </table>
              ${securityBlock}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = [
    headline,
    '',
    bodyText,
    '',
    `Verification code: ${params.code}`,
    `Expires in ${expiryMinutes} minute${expiryMinutes === 1 ? '' : 's'}.`,
    tpl.show_security_tip && footerText ? `\n${footerText}` : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .trim();

  return { fromName, subject, html, text };
}
