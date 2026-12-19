import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EMAIL_TEMPLATE,
  EMAIL_TEMPLATE_PRESETS,
  isSafeLogoUrl,
  mergeEmailTemplate,
  renderOtpEmailTemplate,
  sanitizeHexColor,
} from '@/lib/email-template';
import { emailTemplateConfigSchema } from '@/lib/validation';

describe('Gmail OTP Email Template Engine', () => {
  it('interpolates variables and escapes HTML safely', () => {
    const rendered = renderOtpEmailTemplate(
      {
        ...DEFAULT_EMAIL_TEMPLATE,
        sender_name: 'Acme <Auth>',
        subject: '{{code}} for {{workspace}} ({{expiry_minutes}}m)',
        headline: 'Verify <script>alert(1)</script>',
        body_text: 'Use code for {{workspace}} within {{expiry_minutes}} min.',
      },
      {
        code: '739204',
        workspaceName: 'Acme Corp',
        expirySeconds: 300,
      }
    );

    expect(rendered.fromName).toBe('Acme Auth');
    expect(rendered.subject).toBe('739204 for Acme Corp (5m)');
    expect(rendered.html).toContain('739204');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;');
    expect(rendered.text).toContain('739204');
  });

  it('rejects non-HTTPS logo URLs and invalid hex colors', () => {
    expect(isSafeLogoUrl('https://cdn.example.com/logo.png')).toBe(true);
    expect(isSafeLogoUrl('')).toBe(true);
    expect(isSafeLogoUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeLogoUrl('http://insecure.example.com/logo.png')).toBe(false);

    expect(sanitizeHexColor('#10B981', '#000000')).toBe('#10B981');
    expect(sanitizeHexColor('red', '#6366F1')).toBe('#6366F1');

    const merged = mergeEmailTemplate({
      logo_url: 'javascript:alert(1)',
      accent_color: 'not-a-color',
    });
    expect(merged.logo_url).toBe('');
    expect(merged.accent_color).toBe(DEFAULT_EMAIL_TEMPLATE.accent_color);
  });

  it('ensures every built-in preset passes Zod validation', () => {
    expect(EMAIL_TEMPLATE_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of EMAIL_TEMPLATE_PRESETS) {
      const parsed = emailTemplateConfigSchema.safeParse({
        preset_id: preset.id,
        ...preset.values,
      });
      expect(parsed.success).toBe(true);
    }
  });
});
