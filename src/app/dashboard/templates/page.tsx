'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  DEFAULT_EMAIL_TEMPLATE,
  EMAIL_TEMPLATE_PRESETS,
  renderOtpEmailTemplate,
  type EmailTemplateConfig,
} from '@/lib/email-template';

const TEMPLATE_VARIABLES = [
  { token: '{{code}}', label: 'OTP Code' },
  { token: '{{workspace}}', label: 'Workspace' },
  { token: '{{expiry_minutes}}', label: 'Expiry (min)' },
];

const COLOR_FIELDS: Array<{ key: keyof EmailTemplateConfig; label: string }> = [
  { key: 'accent_color', label: 'Accent bar & badge' },
  { key: 'background_color', label: 'Email canvas' },
  { key: 'card_color', label: 'Card surface' },
  { key: 'text_color', label: 'Headline & text' },
  { key: 'code_bg_color', label: 'OTP box background' },
  { key: 'code_text_color', label: 'OTP code digits' },
];

export default function TemplatesPage() {
  const { user, activeWorkspace } = useWorkspace();
  const { notify } = useToast();

  const [template, setTemplate] = useState<EmailTemplateConfig>({ ...DEFAULT_EMAIL_TEMPLATE });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (user?.email && !testEmail) {
      setTestEmail(user.email);
    }
  }, [user, testEmail]);

  const loadTemplate = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/templates?workspace_id=${activeWorkspace.id}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success && data.template) {
        setTemplate(data.template);
        setUpdatedAt(data.updated_at ?? null);
        setDirty(false);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadTemplate();
  }, [loadTemplate]);

  const updateField = <K extends keyof EmailTemplateConfig>(
    key: K,
    value: EmailTemplateConfig[K]
  ) => {
    setTemplate((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const applyPreset = (presetId: string) => {
    const found = EMAIL_TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setTemplate({
      preset_id: found.id,
      ...found.values,
      logo_url: template.logo_url,
    });
    setDirty(true);
  };

  const handleSave = async () => {
    if (!activeWorkspace) return;
    setSaving(true);
    try {
      const res = await fetch('/api/templates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: activeWorkspace.id,
          template,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to save template', 'error');
        return;
      }
      setTemplate(data.template);
      setUpdatedAt(data.updated_at ?? new Date().toISOString());
      setDirty(false);
      notify('Gmail OTP template saved. All future email OTPs will use this design.', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!activeWorkspace) return;
    setResetting(true);
    try {
      const res = await fetch('/api/templates/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: activeWorkspace.id }),
      });
      const data = await res.json();
      if (res.ok && data.template) {
        setTemplate(data.template);
        setUpdatedAt(null);
        setDirty(false);
        notify('Template restored to default.', 'info');
      } else {
        notify(data.error || 'Unable to reset template', 'error');
      }
    } finally {
      setResetting(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !testEmail.trim()) return;
    setSendingTest(true);
    try {
      const res = await fetch('/api/templates/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: activeWorkspace.id,
          to: testEmail.trim(),
          template,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Failed to send test email', 'error');
        return;
      }
      notify(`Test OTP email sent to ${data.to}. Open Gmail to inspect it live.`, 'success');
    } finally {
      setSendingTest(false);
    }
  };

  const workspaceName = activeWorkspace?.name || 'VeriFlow';
  const expirySeconds = activeWorkspace?.otp_expiry_seconds ?? 300;

  const renderedPreview = useMemo(
    () =>
      renderOtpEmailTemplate(template, {
        code: '482910',
        workspaceName,
        expirySeconds,
      }),
    [template, workspaceName, expirySeconds]
  );

  if (loading && !updatedAt) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-[520px] rounded-2xl lg:col-span-6" />
          <Skeleton className="h-[520px] rounded-2xl lg:col-span-6" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight">Gmail OTP Email Template</h1>
            {dirty ? (
              <Badge dot tone="warning">
                Unsaved changes
              </Badge>
            ) : updatedAt ? (
              <Badge dot tone="success">
                Live
              </Badge>
            ) : (
              <Badge tone="neutral">Default</Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Customize the exact OTP email interface users receive in Gmail for{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">{workspaceName}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={resetting}
            disabled={!activeWorkspace}
            onClick={() => void handleReset()}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset default
          </Button>
          <Button
            size="sm"
            loading={saving}
            disabled={!activeWorkspace}
            onClick={() => void handleSave()}
          >
            <Save className="h-3.5 w-3.5" />
            Save template
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <div className="surface-panel space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold">Quick Theme Presets</h2>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {EMAIL_TEMPLATE_PRESETS.map((preset) => {
                const selected = template.preset_id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`group flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all duration-150 ${
                      selected
                        ? 'border-brand-500 bg-brand-500/10'
                        : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold">{preset.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 pt-0.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: preset.values.card_color }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: preset.values.accent_color }}
                      />
                      {selected ? <Check className="ml-0.5 h-3.5 w-3.5 text-brand-500" /> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="surface-panel space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Email Copy & Branding</h2>
              <div className="flex flex-wrap items-center gap-1">
                {TEMPLATE_VARIABLES.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    title={`Insert ${v.token} into subject`}
                    onClick={() => updateField('subject', `${template.subject} ${v.token}`.trim())}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-600 transition-colors hover:border-brand-500/40 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-brand-300"
                  >
                    {v.token}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="tpl-sender" className="mb-1 block text-xs font-medium">
                  Sender display name
                </label>
                <input
                  id="tpl-sender"
                  type="text"
                  maxLength={80}
                  value={template.sender_name}
                  onChange={(e) => updateField('sender_name', e.target.value)}
                  className="input-field"
                  placeholder="VeriFlow"
                />
              </div>
              <div>
                <label htmlFor="tpl-badge" className="mb-1 block text-xs font-medium">
                  Top eyebrow badge
                </label>
                <input
                  id="tpl-badge"
                  type="text"
                  maxLength={60}
                  value={template.badge_text}
                  onChange={(e) => updateField('badge_text', e.target.value)}
                  className="input-field"
                  placeholder="{{workspace}}"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tpl-subject" className="mb-1 block text-xs font-medium">
                Gmail subject line
              </label>
              <input
                id="tpl-subject"
                type="text"
                maxLength={160}
                value={template.subject}
                onChange={(e) => updateField('subject', e.target.value)}
                className="input-field font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="tpl-logo" className="mb-1 block text-xs font-medium">
                Brand logo URL (optional HTTPS image)
              </label>
              <input
                id="tpl-logo"
                type="url"
                value={template.logo_url}
                onChange={(e) => updateField('logo_url', e.target.value)}
                className="input-field font-mono text-xs"
                placeholder="https://yourdomain.com/logo.png"
              />
            </div>

            <div>
              <label htmlFor="tpl-headline" className="mb-1 block text-xs font-medium">
                Email headline
              </label>
              <input
                id="tpl-headline"
                type="text"
                maxLength={120}
                value={template.headline}
                onChange={(e) => updateField('headline', e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="tpl-body" className="mb-1 block text-xs font-medium">
                Body instructions
              </label>
              <textarea
                id="tpl-body"
                rows={3}
                maxLength={800}
                value={template.body_text}
                onChange={(e) => updateField('body_text', e.target.value)}
                className="input-field resize-y"
              />
            </div>

            <div>
              <label htmlFor="tpl-footer" className="mb-1 block text-xs font-medium">
                Footer security note
              </label>
              <textarea
                id="tpl-footer"
                rows={2}
                maxLength={500}
                value={template.footer_text}
                onChange={(e) => updateField('footer_text', e.target.value)}
                className="input-field resize-y"
              />
            </div>
          </div>

          <div className="surface-panel space-y-4 p-5">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold">Colors & Layout</h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {COLOR_FIELDS.map(({ key, label }) => {
                const val = String(template[key]);
                return (
                  <div key={key}>
                    <label htmlFor={`color-${key}`} className="mb-1 block text-xs font-medium">
                      {label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`color-${key}`}
                        type="color"
                        value={/^#[0-9A-Fa-f]{6}$/.test(val) ? val : '#6366F1'}
                        onChange={(e) => updateField(key, e.target.value as never)}
                        className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-white/15"
                      />
                      <input
                        type="text"
                        value={val}
                        maxLength={7}
                        onChange={(e) => updateField(key, e.target.value as never)}
                        className="input-field font-mono text-xs uppercase"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="tpl-radius" className="font-medium">
                  Card corner radius
                </label>
                <span className="font-mono tabular-nums text-slate-500">
                  {template.border_radius}px
                </span>
              </div>
              <input
                id="tpl-radius"
                type="range"
                min={0}
                max={24}
                step={2}
                value={template.border_radius}
                onChange={(e) => updateField('border_radius', Number(e.target.value))}
                className="w-full accent-brand-500"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={template.show_expiry_badge}
                  onChange={(e) => updateField('show_expiry_badge', e.target.checked)}
                />
                <span>Show expiry pill badge</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={template.show_security_tip}
                  onChange={(e) => updateField('show_security_tip', e.target.checked)}
                />
                <span>Show footer security tip</span>
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-6">
          <div className="surface-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/8">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 text-xs font-semibold">Live Gmail Preview</span>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/70 p-0.5 dark:border-white/10 dark:bg-white/[0.03]">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Desktop Gmail preview"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-[#181E2E] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Mobile Gmail preview"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-[#181E2E] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            <div className="border-b border-slate-200 bg-white px-5 py-4 text-slate-900 dark:border-white/8 dark:bg-[#161B26] dark:text-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{renderedPreview.subject}</p>
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  Inbox
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: template.accent_color }}
                >
                  {(renderedPreview.fromName[0] || 'V').toUpperCase()}
                </div>
                <div className="min-w-0 text-xs">
                  <p className="truncate font-semibold">
                    {renderedPreview.fromName}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      &lt;via Gmail SMTP&gt;
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    to {testEmail || 'recipient@gmail.com'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-center bg-slate-100/80 p-4 dark:bg-[#0B0E15]">
              <iframe
                title="Live Gmail OTP Email Preview"
                sandbox=""
                srcDoc={renderedPreview.html}
                className={`h-[430px] rounded-xl border border-slate-200 bg-transparent transition-all duration-200 dark:border-white/10 ${
                  previewDevice === 'mobile' ? 'w-[360px]' : 'w-full'
                }`}
              />
            </div>
          </div>

          <form onSubmit={handleSendTest} className="surface-panel space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold">Send Live Test to Gmail</h3>
              <span className="font-mono text-[11px] text-slate-500">Sample code: 482910</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="your-inbox@gmail.com"
                className="input-field flex-1"
              />
              <Button
                type="submit"
                variant="secondary"
                loading={sendingTest}
                disabled={!activeWorkspace}
              >
                <Send className="h-3.5 w-3.5" />
                Send test
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
