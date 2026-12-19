import { z } from 'zod';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: passwordSchema,
});

export const signupVerifyOtpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

export const signupResendOtpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32, 'Invalid reset token'),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(32, 'Invalid verification token'),
});

export const deleteAccountSchema = z
  .object({
    password: z.string().optional(),
    confirm_email: z.string().trim().email().toLowerCase().optional(),
  })
  .refine((data) => Boolean(data.password || data.confirm_email), {
    message: 'Password or email confirmation is required to delete your account',
  });

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(100),
  otp_length: z.number().int().min(4).max(8).optional(),
  otp_expiry_seconds: z.number().int().min(30).max(600).optional(),
  otp_type: z.enum(['numeric', 'alphanumeric']).optional(),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  otp_length: z.number().int().min(4).max(8).optional(),
  otp_expiry_seconds: z.number().int().min(30).max(600).optional(),
  otp_type: z.enum(['numeric', 'alphanumeric']).optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  role: z.enum(['admin', 'developer', 'viewer']),
});

export const apiKeyScopeSchema = z.enum(['otp:generate', 'otp:verify', 'analytics:read']);

export const createApiKeySchema = z.object({
  workspace_id: z.string().uuid(),
  label: z.string().trim().min(2, 'Label must be at least 2 characters').max(100),
  mode: z.enum(['test', 'live']),
  scopes: z.array(apiKeyScopeSchema).min(1).default(['otp:generate', 'otp:verify']),
  ip_whitelist: z.array(z.string().trim().min(3).max(64)).max(20).optional().default([]),
});

export const generateOtpSchema = z
  .object({
    recipient: z.string().trim().min(5, 'Recipient is required').max(255),
    channel: z.enum(['email', 'sms']).optional().default('email'),
    length: z.number().int().min(4).max(8).optional(),
    expiry: z.number().int().min(30).max(600).optional(),
    type: z.enum(['numeric', 'alphanumeric']).optional(),
    idempotency_key: z.string().trim().min(1).max(128).optional(),
    metadata: z.record(z.unknown()).optional().default({}),
  })
  .superRefine((data, ctx) => {
    if (data.channel === 'email' && !EMAIL_REGEX.test(data.recipient)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recipient'],
        message: 'Recipient must be a valid email address',
      });
    }
    if (data.channel === 'sms') {
      const normalized = data.recipient.replace(/[\s\-().]/g, '');
      if (!E164_PHONE_REGEX.test(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['recipient'],
          message: 'Phone number must be in E.164 format (e.g. +919876543210)',
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    recipient:
      data.channel === 'email'
        ? data.recipient.toLowerCase()
        : data.recipient.replace(/[\s\-().]/g, ''),
  }));

export const verifyOtpSchema = z
  .object({
    otp_id: z.string().uuid('Invalid otp_id').optional(),
    recipient: z.string().trim().min(5).max(255).optional(),
    code: z.string().trim().min(4).max(8),
  })
  .refine((data) => Boolean(data.otp_id || data.recipient), {
    message: 'Either otp_id or recipient is required',
  })
  .transform((data) => ({
    ...data,
    recipient: data.recipient
      ? data.recipient.includes('@')
        ? data.recipient.toLowerCase()
        : data.recipient.replace(/[\s\-().]/g, '')
      : undefined,
  }));

export const resendOtpSchema = z.object({
  otp_id: z.string().uuid('Invalid otp_id'),
});

export const emailTemplateConfigSchema = z.object({
  preset_id: z.string().trim().min(1).max(32).default('obsidian-dark'),
  sender_name: z.string().trim().min(1, 'Sender name is required').max(80),
  subject: z.string().trim().min(3, 'Subject line is required').max(160),
  logo_url: z
    .string()
    .trim()
    .max(500)
    .refine((val) => val === '' || val.startsWith('https://'), 'Logo URL must start with https://')
    .default(''),
  badge_text: z.string().trim().max(60).default(''),
  headline: z.string().trim().min(2, 'Headline is required').max(120),
  body_text: z.string().trim().min(5, 'Body copy is required').max(800),
  footer_text: z.string().trim().max(500).default(''),
  accent_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  background_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  card_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  text_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  code_bg_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  code_text_color: z.string().regex(HEX_COLOR_REGEX, 'Use a valid #RRGGBB hex color'),
  border_radius: z.number().int().min(0).max(24).default(12),
  show_expiry_badge: z.boolean().default(true),
  show_security_tip: z.boolean().default(true),
});

export const saveEmailTemplateSchema = z.object({
  workspace_id: z.string().uuid(),
  template: emailTemplateConfigSchema,
});

export const testEmailTemplateSchema = z.object({
  workspace_id: z.string().uuid(),
  to: z.string().trim().email('Enter a valid email address').toLowerCase(),
  template: emailTemplateConfigSchema.optional(),
});

export const webhookEventSchema = z.enum([
  'otp.sent',
  'otp.verified',
  'otp.failed',
  'otp.expired',
]);

export const createWebhookSchema = z.object({
  workspace_id: z.string().uuid(),
  url: z.string().url('Enter a valid HTTPS URL').refine(
    (u) => u.startsWith('https://') || u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1'),
    'Webhook URL must use HTTPS'
  ),
  events: z.array(webhookEventSchema).min(1, 'Select at least one webhook event'),
});

export const updateWebhookSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(webhookEventSchema).min(1).optional(),
  active: z.boolean().optional(),
});

export const aiChatSchema = z.object({
  workspace_id: z.string().uuid().optional(),
  current_page: z.string().max(100).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1)
    .max(20),
});
