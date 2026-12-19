'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus } from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface MemberRow {
  id: string;
  user_id: string | null;
  email: string;
  name: string | null;
  role: string;
  created_at: string;
}

export default function WorkspacesPage() {
  const { workspaces, activeWorkspace, setActiveWorkspaceId, refreshSession } = useWorkspace();
  const { notify } = useToast();

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [editName, setEditName] = useState('');
  const [otpLength, setOtpLength] = useState(6);
  const [otpExpiry, setOtpExpiry] = useState(300);
  const [otpType, setOtpType] = useState<'numeric' | 'alphanumeric'>('numeric');
  const [saving, setSaving] = useState(false);

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'developer' | 'viewer'>('developer');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!activeWorkspace) return;
    setEditName(activeWorkspace.name);
    setOtpLength(activeWorkspace.otp_length);
    setOtpExpiry(activeWorkspace.otp_expiry_seconds);
    setOtpType(activeWorkspace.otp_type);
  }, [activeWorkspace]);

  const loadMembers = useCallback(async () => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/members`, { cache: 'no-store' });
    const data = await res.json();
    if (data.success) setMembers(data.members);
  }, [activeWorkspace]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to create workspace', 'error');
        return;
      }
      setNewName('');
      await refreshSession();
      setActiveWorkspaceId(data.workspace.id);
      notify('Workspace created.', 'success');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          otp_length: otpLength,
          otp_expiry_seconds: otpExpiry,
          otp_type: otpType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to update workspace', 'error');
        return;
      }
      await refreshSession();
      notify('Workspace configuration updated.', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setInviting(true);
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to invite member', 'error');
        return;
      }
      setInviteEmail('');
      await loadMembers();
      notify('Invitation saved and sent.', 'success');
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activeWorkspace) return;
    const res = await fetch(
      `/api/workspaces/${activeWorkspace.id}/members?member_id=${memberId}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      await loadMembers();
      notify('Member removed.', 'info');
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!activeWorkspace) return;
    if (!window.confirm(`Delete workspace "${activeWorkspace.name}" and all its keys and logs?`)) {
      return;
    }
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshSession();
      notify('Workspace deleted.', 'info');
    } else {
      const d = await res.json().catch(() => null);
      notify(d?.error || 'Unable to delete workspace', 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Workspaces & Team</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Create isolated environments, configure default OTP rules, and manage member roles.
        </p>
      </div>

      <form onSubmit={handleCreateWorkspace} className="surface-panel flex flex-col gap-3 p-5 sm:flex-row">
        <input
          type="text"
          required
          minLength={2}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New workspace name (e.g. Staging API)"
          className="input-field flex-1"
        />
        <Button type="submit" loading={creating}>
          <Plus className="h-4 w-4" />
          Create workspace
        </Button>
      </form>

      {workspaces.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => setActiveWorkspaceId(ws.id)}
              className={`surface-card surface-card-interactive p-4 text-left ${
                ws.id === activeWorkspace?.id ? 'border-brand-500 ring-1 ring-brand-500/30' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{ws.name}</span>
                <Badge tone={ws.id === activeWorkspace?.id ? 'brand' : 'neutral'}>{ws.role}</Badge>
              </div>
              <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">{ws.slug}</p>
            </button>
          ))}
        </div>
      ) : null}

      {activeWorkspace ? (
        <>
          <form onSubmit={handleSaveSettings} className="surface-panel space-y-4 p-5">
            <h2 className="text-sm font-semibold">Workspace OTP Defaults ({activeWorkspace.name})</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ws-name" className="mb-1 block text-xs font-medium">
                  Workspace name
                </label>
                <input
                  id="ws-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="ws-type" className="mb-1 block text-xs font-medium">
                  Default OTP format
                </label>
                <select
                  id="ws-type"
                  value={otpType}
                  onChange={(e) => setOtpType(e.target.value as 'numeric' | 'alphanumeric')}
                  className="input-field"
                >
                  <option value="numeric">Numeric (0-9)</option>
                  <option value="alphanumeric">Alphanumeric (A-Z, 2-9)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ws-len" className="mb-1 block text-xs font-medium">
                  Default length (4–8)
                </label>
                <input
                  id="ws-len"
                  type="number"
                  min={4}
                  max={8}
                  value={otpLength}
                  onChange={(e) => setOtpLength(Number(e.target.value))}
                  className="input-field font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ws-exp" className="mb-1 block text-xs font-medium">
                  Default expiry seconds (30–600)
                </label>
                <input
                  id="ws-exp"
                  type="number"
                  min={30}
                  max={600}
                  value={otpExpiry}
                  onChange={(e) => setOtpExpiry(Number(e.target.value))}
                  className="input-field font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {activeWorkspace.role === 'owner' ? (
                <Button type="button" variant="danger" size="sm" onClick={() => void handleDeleteWorkspace()}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete workspace
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>

          <div className="surface-panel space-y-4 p-5">
            <h2 className="text-sm font-semibold">Team Members</h2>

            <form onSubmit={handleInvite} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="input-field flex-1"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'admin' | 'developer' | 'viewer')}
                className="input-field sm:w-36"
              >
                <option value="admin">Admin</option>
                <option value="developer">Developer</option>
                <option value="viewer">Viewer</option>
              </select>
              <Button type="submit" loading={inviting}>
                <UserPlus className="h-4 w-4" />
                Invite
              </Button>
            </form>

            <div className="divide-y divide-slate-200/70 text-xs dark:divide-white/6">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{m.name || m.email}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {m.email} {!m.user_id ? '(pending signup)' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{m.role}</Badge>
                    {m.role !== 'owner' ? (
                      <Button variant="ghost" size="sm" onClick={() => void handleRemoveMember(m.id)}>
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
