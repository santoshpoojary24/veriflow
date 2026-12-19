'use client';

import React, { useEffect, useState } from 'react';
import { Download, Activity } from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';

interface LogRow {
  id: string;
  recipient: string;
  channel: string;
  status: string;
  attempts: number;
  max_attempts: number;
  latency_ms: number | null;
  key_prefix: string | null;
  created_at: string;
  verified_at: string | null;
}

const STATUSES = ['all', 'sent', 'verified', 'failed', 'expired'] as const;

export default function LogsPage() {
  const { activeWorkspace } = useWorkspace();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    setLoading(true);
    fetch(`/api/logs?workspace_id=${activeWorkspace.id}&status=${status}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (active && d.success) setLogs(d.logs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeWorkspace, status]);

  const exportCsv = () => {
    if (!activeWorkspace) return;
    window.location.href = `/api/logs?workspace_id=${activeWorkspace.id}&status=${status}&format=csv`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Delivery Logs</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Masked recipient audit trail for every OTP generated in this workspace.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!activeWorkspace}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all duration-150 ${
              status === s
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="surface-panel overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Activity className="h-5 w-5 text-slate-400" />
            <p className="mt-2.5 text-sm font-medium">No OTP records match this filter</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try switching the status filter or send a test OTP from the Playground.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-white/8 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">OTP ID</th>
                  <th className="px-5 py-3 font-medium">Recipient</th>
                  <th className="px-5 py-3 font-medium">Channel</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Key Prefix</th>
                  <th className="px-5 py-3 font-medium">Attempts</th>
                  <th className="px-5 py-3 font-medium">Latency</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
                {logs.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {row.id.slice(0, 8)}...
                    </td>
                    <td className="px-5 py-3 font-mono">{row.recipient}</td>
                    <td className="px-5 py-3">
                      <Badge tone="neutral">{row.channel}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        dot
                        tone={
                          row.status === 'verified'
                            ? 'success'
                            : row.status === 'failed'
                              ? 'error'
                              : row.status === 'expired'
                                ? 'warning'
                                : 'brand'
                        }
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-500 dark:text-slate-400">
                      {row.key_prefix ?? '—'}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums">
                      {row.attempts}/{row.max_attempts}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {row.latency_ms !== null ? `${row.latency_ms}ms` : '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
