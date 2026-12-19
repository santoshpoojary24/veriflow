'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, KeyRound, Plus, FlaskConical, Activity } from 'lucide-react';
import { UsageChart, type UsagePoint } from '@/components/charts/UsageChart';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';

interface AnalyticsPayload {
  summary: {
    total_sent: number;
    verified: number;
    failed: number;
    success_rate: number;
    avg_latency_ms: number;
    monthly_used: number;
    monthly_limit: number;
    active_keys: number;
  };
  series: UsagePoint[];
  recent: Array<{
    id: string;
    recipient: string;
    channel: string;
    status: string;
    attempts: number;
    latency_ms: number | null;
    created_at: string;
  }>;
}

export default function DashboardOverviewPage() {
  const { activeWorkspace, loading: wsLoading, refreshSession } = useWorkspace();
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    setLoading(true);
    fetch(`/api/analytics?workspace_id=${activeWorkspace.id}&range=${range}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (active && json.success) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeWorkspace, range]);

  const handleQuickCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setCreatingWs(true);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newWsName.trim() }),
      });
      if (res.ok) {
        setNewWsName('');
        await refreshSession();
      }
    } finally {
      setCreatingWs(false);
    }
  };

  if (wsLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (!activeWorkspace) {
    return (
      <div className="mx-auto max-w-xl py-10 animate-slide-up">
        <div className="surface-panel p-7">
          <p className="font-mono text-[11px] uppercase tracking-wider text-brand-500">Get started</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Create your first workspace</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Workspaces isolate API keys, OTP delivery logs, rate limits, and webhooks per project or environment.
          </p>
          <form onSubmit={handleQuickCreateWorkspace} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              required
              minLength={2}
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. Production App"
              className="input-field flex-1"
            />
            <Button type="submit" loading={creatingWs}>
              <Plus className="h-4 w-4" />
              Create workspace
            </Button>
          </form>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const quotaPct = summary
    ? Math.min(100, Math.round((summary.monthly_used / summary.monthly_limit) * 100))
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{activeWorkspace.name}</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Slug: <span className="font-mono">{activeWorkspace.slug}</span> · Free tier usage:{' '}
            <span className="font-mono tabular-nums">
              {summary?.monthly_used ?? 0} / {summary?.monthly_limit ?? 500}
            </span>{' '}
            OTPs this month
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/70 p-0.5 dark:border-white/10 dark:bg-white/[0.03]">
            {(['7d', '30d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-all duration-150 ${
                  range === r
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <Link href="/dashboard/playground">
            <Button size="sm">
              <FlaskConical className="h-3.5 w-3.5" />
              Test OTP
            </Button>
          </Link>
        </div>
      </div>

      {/* Onboarding checklist when workspace has no keys or no sent OTPs */}
      {summary && (summary.active_keys === 0 || summary.total_sent === 0) ? (
        <div className="surface-card p-5 animate-slide-up">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand-500">
            Quickstart checklist
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <p className="text-sm font-medium">1. Workspace created</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{activeWorkspace.name} is ready.</p>
              </div>
            </div>

            <Link
              href="/dashboard/api-keys"
              className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-500/40 dark:border-white/8"
            >
              <div className="flex items-start gap-3">
                {summary.active_keys > 0 ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                )}
                <div>
                  <p className="text-sm font-medium">2. Generate API key</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {summary.active_keys > 0
                      ? `${summary.active_keys} active key(s)`
                      : 'Create a test or live key'}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-500" />
            </Link>

            <Link
              href="/dashboard/playground"
              className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-500/40 dark:border-white/8"
            >
              <div className="flex items-start gap-3">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <div>
                  <p className="text-sm font-medium">3. Send & verify first OTP</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Test Email or SMS in Playground
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-500" />
            </Link>
          </div>
        </div>
      ) : null}

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: `OTPs Sent (${range})`, value: summary?.total_sent ?? 0 },
          { label: 'Verified', value: summary?.verified ?? 0 },
          { label: 'Failed / Expired', value: summary?.failed ?? 0 },
          {
            label: 'Success Rate',
            value: `${summary?.success_rate ?? 0}%`,
            sub: summary?.avg_latency_ms ? `Avg ${summary.avg_latency_ms}ms` : 'No latency samples yet',
          },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="surface-card p-5 animate-slide-up"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {loading && !data ? <Skeleton className="h-7 w-16" /> : stat.value}
            </p>
            {stat.sub ? (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{stat.sub}</p>
            ) : null}
          </div>
        ))}
      </div>

      {/* Monthly Quota Bar */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-300">Monthly Free Tier Quota</span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {summary?.monthly_used ?? 0} / {summary?.monthly_limit ?? 500} ({quotaPct}%)
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-brand-500 transition-all duration-500 ease-smooth"
            style={{ width: `${quotaPct}%` }}
          />
        </div>
      </div>

      {/* Usage Chart */}
      <div className="surface-panel p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Delivery & Verification Volume</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">UTC daily totals</span>
        </div>
        <UsageChart data={data?.series ?? []} />
      </div>

      {/* Recent Activity */}
      <div className="surface-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-white/8">
          <h2 className="text-sm font-semibold">Recent OTP Activity</h2>
          <Link
            href="/dashboard/logs"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-500 transition-colors hover:text-brand-400"
          >
            View all logs
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : data && data.recent.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-white/8 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Recipient</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Attempts</th>
                  <th className="px-5 py-2.5 font-medium">Latency</th>
                  <th className="px-5 py-2.5 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
                {data.recent.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-3 font-mono">{row.recipient}</td>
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
                    <td className="px-5 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {row.attempts}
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
        ) : (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Activity className="h-5 w-5 text-slate-400" />
            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              No OTP requests recorded yet
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Activity appears here in real time once you send an OTP.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
