'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export default function SettingsPage() {
  const router = useRouter();
  const { user } = useWorkspace();
  const { notify } = useToast();
  const [password, setPassword] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  const hasPassword = user?.has_password !== false;
  const providerLabel =
    user?.auth_provider === 'google'
      ? 'Google Sign-In'
      : user?.auth_provider === 'both'
        ? 'Email & Google'
        : 'Email & Password';

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm('Permanently delete your account and all owned workspaces?')) return;
    setDeleting(true);
    try {
      const payload = hasPassword
        ? { password }
        : { confirm_email: confirmEmail.trim().toLowerCase() };

      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to delete account', 'error');
        return;
      }
      router.replace('/');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Account Settings</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Review your profile verification status, sign-in method, and security controls.
        </p>
      </div>

      <div className="surface-panel divide-y divide-slate-200/70 text-sm dark:divide-white/6">
        <div className="flex items-center justify-between px-5 py-3.5">
          <span className="text-slate-500 dark:text-slate-400">Name</span>
          <span className="font-medium">{user?.name || '—'}</span>
        </div>
        <div className="flex items-center justify-between px-5 py-3.5">
          <span className="text-slate-500 dark:text-slate-400">Email</span>
          <span className="font-mono text-xs">{user?.email || '—'}</span>
        </div>
        <div className="flex items-center justify-between px-5 py-3.5">
          <span className="text-slate-500 dark:text-slate-400">Sign-in method</span>
          <Badge tone="brand">{providerLabel}</Badge>
        </div>
        <div className="flex items-center justify-between px-5 py-3.5">
          <span className="text-slate-500 dark:text-slate-400">Email verification</span>
          <Badge dot tone={user?.email_verified ? 'success' : 'warning'}>
            {user?.email_verified ? 'Verified' : 'Pending verification'}
          </Badge>
        </div>
      </div>

      <form onSubmit={handleDeleteAccount} className="surface-panel space-y-4 border-rose-500/25 p-5">
        <div>
          <h2 className="text-sm font-semibold text-rose-600 dark:text-rose-400">Danger Zone</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Deleting your account permanently removes your profile and all workspaces you own, including API keys, templates, and OTP logs.
          </p>
        </div>

        {hasPassword ? (
          <div>
            <label htmlFor="del-pw" className="mb-1.5 block text-xs font-medium">
              Confirm with your current password
            </label>
            <input
              id="del-pw"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="del-email" className="mb-1.5 block text-xs font-medium">
              Type your email ({user?.email}) to confirm deletion
            </label>
            <input
              id="del-email"
              type="email"
              required
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={user?.email || 'you@example.com'}
              className="input-field font-mono text-xs"
            />
          </div>
        )}

        <Button type="submit" variant="danger" loading={deleting}>
          Permanently delete account
        </Button>
      </form>
    </div>
  );
}
