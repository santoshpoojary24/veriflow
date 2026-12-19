'use client';

import React from 'react';
import Link from 'next/link';
import { BarChart3, ArrowRight } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface UsagePoint {
  day: string;
  sent: number;
  verified: number;
  failed: number;
}

export function UsageChart({ data }: { data: UsagePoint[] }) {
  const hasAnyVolume = data.some((d) => d.sent > 0 || d.verified > 0 || d.failed > 0);

  if (!hasAnyVolume) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center dark:border-white/10 dark:bg-white/[0.015]">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 dark:border-white/10 dark:bg-white/[0.03]">
          <BarChart3 className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
          No OTP traffic recorded in this period
        </p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Send your first OTP from the Playground or via POST /api/v1/otp/generate to inspect daily delivery and verification trends.
        </p>
        <Link
          href="/dashboard/playground"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 transition-colors hover:text-brand-500 dark:text-brand-400"
        >
          Open Playground
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-500" />
          Sent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Verified
        </span>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="vfSentGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366F1" stopOpacity={0.26} />
                <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="vfVerifiedGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fontSize: 11, fill: '#94A3B8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: string) => v.slice(5)}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: '#94A3B8' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#111520',
                borderColor: 'rgba(255,255,255,0.12)',
                borderRadius: '10px',
                fontSize: '12px',
                color: '#F1F5F9',
                boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
              }}
            />
            <Area
              type="monotone"
              dataKey="sent"
              name="Sent"
              stroke="#6366F1"
              strokeWidth={2}
              fill="url(#vfSentGrad)"
              animationDuration={450}
            />
            <Area
              type="monotone"
              dataKey="verified"
              name="Verified"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#vfVerifiedGrad)"
              animationDuration={550}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
