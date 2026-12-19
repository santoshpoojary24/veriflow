'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Plus, RefreshCw, Trash2, AlertTriangle, KeyRound } from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';

interface ApiKeyItem {
  id: string;
  label: string;
  key_prefix: string;
  mode: 'test' | 'live';
  scopes: string[];
  ip_whitelist: string[];
  last_used_at: string | null;
  revoked: boolean;
  created_at: string;
}

const ALL_SCOPES = ['otp:generate', 'otp:verify', 'analytics:read'] as const;

export default function ApiKeysPage() {
  const { activeWorkspace } = useWorkspace();
  const { notify } = useToast();
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<'test' | 'live'>('test');
  const [scopes, setScopes] = useState<string[]>(['otp:generate', 'otp:verify']);
  const [ipText, setIpText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/keys?workspace_id=${activeWorkspace.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) setKeys(data.keys);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const toggleScope = (scope: string) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSubmitting(true);
    try {
      const ipWhitelist = ipText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: activeWorkspace.id,
          label,
          mode,
          scopes,
          ip_whitelist: ipWhitelist,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Failed to create API key', 'error');
        return;
      }
      setCreateOpen(false);
      setLabel('');
      setIpText('');
      setRevealedKey(data.plaintext_key);
      await loadKeys();
      notify('API key created. Copy it now—it will not be shown again.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    const res = await fetch(`/api/keys/${id}`, { method: 'DELETE' });
    if (res.ok) {
      notify('API key revoked', 'info');
      await loadKeys();
    } else {
      const d = await res.json().catch(() => null);
      notify(d?.error || 'Unable to revoke key', 'error');
    }
  };

  const handleRotate = async (id: string) => {
    const res = await fetch(`/api/keys/${id}`, { method: 'PATCH' });
    const data = await res.json();
    if (res.ok && data.plaintext_key) {
      setRevealedKey(data.plaintext_key);
      notify('Key rotated. Previous key has been revoked.', 'success');
      await loadKeys();
    } else {
      notify(data.error || 'Unable to rotate key', 'error');
    }
  };

  const copyRevealed = async () => {
    if (!revealedKey) return;
    await navigator.clipboard.writeText(revealedKey);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">API Keys</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Keys are stored as SHA-256 hashes. Full plaintext keys are displayed once on creation.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={!activeWorkspace}>
          <Plus className="h-4 w-4" />
          New API Key
        </Button>
      </div>

      <div className="surface-panel overflow-hidden">
        {loading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : keys.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-white/10 dark:bg-white/[0.03]">
              <KeyRound className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium">No API keys in this workspace</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Generate a test or live key to authenticate requests to /api/v1/otp/*.
            </p>
            <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Generate your first key
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-white/8 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Label</th>
                  <th className="px-5 py-3 font-medium">Prefix</th>
                  <th className="px-5 py-3 font-medium">Mode</th>
                  <th className="px-5 py-3 font-medium">Scopes</th>
                  <th className="px-5 py-3 font-medium">Last Used</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
                {keys.map((k) => (
                  <tr
                    key={k.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-3.5 font-medium">{k.label}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-500 dark:text-slate-300">
                      {k.key_prefix}••••••••
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={k.mode === 'live' ? 'brand' : 'neutral'}>{k.mode}</Badge>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {k.scopes.join(', ')}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                      {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge dot tone={k.revoked ? 'error' : 'success'}>
                        {k.revoked ? 'Revoked' : 'Active'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {!k.revoked ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleRotate(k.id)}
                            title="Rotate key"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Rotate
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => void handleRevoke(k.id)}
                            title="Revoke key"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Revoke
                          </Button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create API Key"
        description="Scope permissions and optionally restrict usage to specific IP addresses."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="key-label" className="mb-1.5 block text-xs font-medium">
              Key label
            </label>
            <input
              id="key-label"
              type="text"
              required
              minLength={2}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Production Backend"
              className="input-field"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium">Environment mode</span>
            <div className="grid grid-cols-2 gap-2">
              {(['test', 'live'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all duration-150 ${
                    mode === m
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-300'
                      : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20'
                  }`}
                >
                  <div className="capitalize">{m} mode</div>
                  <div className="mt-0.5 font-mono text-[11px] opacity-70">vk_{m}_...</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium">Scopes</span>
            <div className="flex flex-wrap gap-2">
              {ALL_SCOPES.map((sc) => (
                <label
                  key={sc}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    scopes.includes(sc)
                      ? 'border-brand-500/50 bg-brand-500/10 text-brand-700 dark:text-brand-300'
                      : 'border-slate-200 dark:border-white/10'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={scopes.includes(sc)}
                    onChange={() => toggleScope(sc)}
                  />
                  <span className="font-mono">{sc}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ip-list" className="mb-1.5 block text-xs font-medium">
              IP Whitelist (optional, comma-separated)
            </label>
            <input
              id="ip-list"
              type="text"
              value={ipText}
              onChange={(e) => setIpText(e.target.value)}
              placeholder="Leave empty to allow all IPs"
              className="input-field font-mono text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={scopes.length === 0}>
              Generate key
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(revealedKey)}
        onClose={() => setRevealedKey(null)}
        title="Save your API key"
        description="For your security, VeriFlow only stores a SHA-256 hash. You will not be able to view this key again."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Store this key in your server environment variables. Never commit it to source control.</span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090B10]">
            <code className="flex-1 break-all font-mono text-xs">{revealedKey}</code>
            <Button size="sm" variant="secondary" onClick={() => void copyRevealed()}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setRevealedKey(null)}>I have saved this key</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
