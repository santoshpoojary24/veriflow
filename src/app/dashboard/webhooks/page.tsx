'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Send, Trash2, Copy, Check, Webhook as WebhookIcon } from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';

interface WebhookItem {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  delivery_count: number;
  last_status: number | null;
  created_at: string;
}

const EVENTS = ['otp.sent', 'otp.verified', 'otp.failed', 'otp.expired'] as const;

export default function WebhooksPage() {
  const { activeWorkspace } = useWorkspace();
  const { notify } = useToast();
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['otp.sent', 'otp.verified']);
  const [submitting, setSubmitting] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadWebhooks = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/webhooks?workspace_id=${activeWorkspace.id}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success) setWebhooks(data.webhooks);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const toggleEvent = (ev: string) => {
    setSelectedEvents((prev) =>
      prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: activeWorkspace.id,
          url,
          events: selectedEvents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to create webhook', 'error');
        return;
      }
      setOpen(false);
      setUrl('');
      setRevealedSecret(data.signing_secret);
      await loadWebhooks();
      notify('Webhook endpoint created.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (wh: WebhookItem) => {
    const res = await fetch(`/api/webhooks/${wh.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !wh.active }),
    });
    if (res.ok) {
      await loadWebhooks();
      notify(wh.active ? 'Webhook paused' : 'Webhook enabled', 'info');
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/webhooks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadWebhooks();
      notify('Webhook removed', 'info');
    }
  };

  const handleTest = async (id: string) => {
    const res = await fetch(`/api/webhooks/${id}/test`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      notify(`Test event delivered (HTTP ${data.delivery.statusCode})`, 'success');
    } else {
      notify(`Delivery failed: ${data.delivery?.error || data.error || 'Unknown error'}`, 'error');
    }
    await loadWebhooks();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Webhooks</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Receive HMAC-SHA256 signed HTTP POST notifications for OTP lifecycle events.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={!activeWorkspace}>
          <Plus className="h-4 w-4" />
          Add endpoint
        </Button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : webhooks.length === 0 ? (
          <div className="surface-panel flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-white/10 dark:bg-white/[0.03]">
              <WebhookIcon className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium">No webhook endpoints configured</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Add an HTTPS endpoint to verify signatures via the X-VeriFlow-Signature header.
            </p>
            <Button className="mt-4" size="sm" onClick={() => setOpen(true)} disabled={!activeWorkspace}>
              <Plus className="h-3.5 w-3.5" />
              Add your first endpoint
            </Button>
          </div>
        ) : (
          webhooks.map((wh) => (
            <div
              key={wh.id}
              className="surface-card flex flex-wrap items-center justify-between gap-4 p-5 animate-slide-up"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="truncate font-mono text-xs font-medium">{wh.url}</code>
                  <Badge dot tone={wh.active ? 'success' : 'neutral'}>
                    {wh.active ? 'Active' : 'Paused'}
                  </Badge>
                  {wh.last_status ? (
                    <Badge tone={wh.last_status < 300 ? 'success' : 'error'}>
                      Last HTTP {wh.last_status}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {wh.events.map((ev) => (
                    <span
                      key={ev}
                      className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/6 dark:text-slate-300"
                    >
                      {ev}
                    </span>
                  ))}
                  <span className="ml-2 text-xs tabular-nums text-slate-500">
                    {wh.delivery_count} deliveries
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => void handleTest(wh.id)}>
                  <Send className="h-3.5 w-3.5" />
                  Send test
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void handleToggleActive(wh)}>
                  {wh.active ? 'Pause' : 'Enable'}
                </Button>
                <Button variant="danger" size="sm" onClick={() => void handleDelete(wh.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add webhook endpoint"
        description="Requests are signed with HMAC-SHA256 and retried up to 3 times with exponential backoff."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="wh-url" className="mb-1.5 block text-xs font-medium">
              Endpoint URL (HTTPS)
            </label>
            <input
              id="wh-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.yourapp.com/webhooks/veriflow"
              className="input-field font-mono text-xs"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium">Subscribed events</span>
            <div className="grid grid-cols-2 gap-2">
              {EVENTS.map((ev) => (
                <label
                  key={ev}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                    selectedEvents.includes(ev)
                      ? 'border-brand-500/50 bg-brand-500/10 text-brand-700 dark:text-brand-300'
                      : 'border-slate-200 dark:border-white/10'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(ev)}
                    onChange={() => toggleEvent(ev)}
                  />
                  <span className="font-mono">{ev}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={selectedEvents.length === 0}>
              Create webhook
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(revealedSecret)}
        onClose={() => setRevealedSecret(null)}
        title="Webhook signing secret"
        description="Use this secret to verify X-VeriFlow-Signature headers on incoming webhook payloads."
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090B10]">
            <code className="flex-1 break-all font-mono text-xs">{revealedSecret}</code>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                if (!revealedSecret) return;
                await navigator.clipboard.writeText(revealedSecret);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setRevealedSecret(null)}>Done</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
