import nodemailer from 'nodemailer';
import {
  renderOtpEmailTemplate,
  type EmailTemplateConfig,
} from './email-template';
import { isVercelRuntime, requireEnv } from './env';

let localTransporter: nodemailer.Transporter | null = null;

function createSmtpTransporter(): nodemailer.Transporter {
  const user = requireEnv('GMAIL_USER');
  const pass = requireEnv('GMAIL_APP_PASSWORD').replace(/\s+/g, '');

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: { user, pass },
  });
}

async function sendMailWithTransport(
  options: nodemailer.SendMailOptions
): Promise<nodemailer.SentMessageInfo> {
  if (isVercelRuntime()) {
    const transporter = createSmtpTransporter();
    try {
      return await transporter.sendMail(options);
    } finally {
      transporter.close();
    }
  }

  if (!localTransporter) {
    localTransporter = createSmtpTransporter();
  }
  return localTransporter.sendMail(options);
}

function getFromHeader(displayName = 'VeriFlow'): string {
  const safeDisplay = displayName.replace(/[\r\n<>"]/g, '').trim() || 'VeriFlow';
  return `${safeDisplay} <${requireEnv('GMAIL_USER')}>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendOtpEmail(params: {
  to: string;
  code: string;
  workspaceName: string;
  expirySeconds: number;
  template?: Partial<EmailTemplateConfig> | null;
}): Promise<{ id: string }> {
  const rendered = renderOtpEmailTemplate(params.template, {
    code: params.code,
    workspaceName: params.workspaceName,
    expirySeconds: params.expirySeconds,
  });

  const info = await sendMailWithTransport({
    from: getFromHeader(rendered.fromName),
    to: params.to,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  return { id: info.messageId };
}

export async function sendRegistrationOtpEmail(params: {
  to: string;
  name: string;
  code: string;
  expirySeconds: number;
}): Promise<{ id: string }> {
  const safeName = params.name.trim() || 'there';
  const rendered = renderOtpEmailTemplate(
    {
      sender_name: 'VeriFlow',
      subject: '{{code}} — verify your VeriFlow account',
      badge_text: 'ACCOUNT REGISTRATION',
      headline: `Welcome, ${safeName}`,
      body_text:
        'Enter this 6-digit verification code to finish creating your VeriFlow account. It expires in {{expiry_minutes}} minutes.',
      footer_text:
        'If you did not start creating a VeriFlow account, you can safely ignore this email.',
    },
    {
      code: params.code,
      workspaceName: 'VeriFlow',
      expirySeconds: params.expirySeconds,
    }
  );

  const info = await sendMailWithTransport({
    from: getFromHeader(rendered.fromName),
    to: params.to,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  return { id: info.messageId };
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);

  await sendMailWithTransport({
    from: getFromHeader(),
    to: params.to,
    subject: 'Verify your VeriFlow email address',
    html: `
<div style="max-width:480px;margin:0 auto;padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <h2 style="margin:0 0 12px;font-size:20px;">Verify your email</h2>
  <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
    Hi ${safeName}, click the button below to confirm your email address for VeriFlow. This link expires in 24 hours.
  </p>
  <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background-color:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
    Verify Email Address
  </a>
  <p style="margin:20px 0 0;font-size:12px;color:#64748B;word-break:break-all;">Or open: ${safeUrl}</p>
</div>`,
    text: `Hi ${params.name},\n\nVerify your VeriFlow email address by opening this link (valid for 24 hours):\n${params.verifyUrl}`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
}): Promise<void> {
  const safeUrl = escapeHtml(params.resetUrl);

  await sendMailWithTransport({
    from: getFromHeader(),
    to: params.to,
    subject: 'Reset your VeriFlow password',
    html: `
<div style="max-width:480px;margin:0 auto;padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <h2 style="margin:0 0 12px;font-size:20px;">Password reset request</h2>
  <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
    We received a request to reset your VeriFlow password. This link expires in 1 hour.
  </p>
  <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background-color:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
    Reset Password
  </a>
  <p style="margin:20px 0 0;font-size:12px;color:#64748B;">If you did not request this, you can safely ignore this email.</p>
</div>`,
    text: `Reset your VeriFlow password (valid for 1 hour):\n${params.resetUrl}`,
  });
}

export async function sendWorkspaceInviteEmail(params: {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  signupUrl: string;
}): Promise<void> {
  const safeWs = escapeHtml(params.workspaceName);
  const safeInviter = escapeHtml(params.inviterName);
  const safeRole = escapeHtml(params.role);
  const safeUrl = escapeHtml(params.signupUrl);

  await sendMailWithTransport({
    from: getFromHeader(),
    to: params.to,
    subject: `You were invited to ${params.workspaceName} on VeriFlow`,
    html: `
<div style="max-width:480px;margin:0 auto;padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <h2 style="margin:0 0 12px;font-size:20px;">Workspace invitation</h2>
  <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
    ${safeInviter} invited you to join <strong>${safeWs}</strong> as a <strong>${safeRole}</strong> on VeriFlow.
  </p>
  <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background-color:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
    Open VeriFlow
  </a>
</div>`,
    text: `${params.inviterName} invited you to join ${params.workspaceName} as ${params.role} on VeriFlow: ${params.signupUrl}`,
  });
}
