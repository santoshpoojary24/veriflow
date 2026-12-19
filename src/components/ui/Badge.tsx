import React from 'react';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'success' | 'error' | 'warning' | 'brand';

export function Badge({
  tone = 'neutral',
  dot = false,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const tones: Record<Tone, string> = {
    neutral:
      'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20',
    success:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    error:
      'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
    warning:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    brand:
      'bg-brand-500/10 text-brand-700 dark:text-brand-400 border-brand-500/25',
  };

  const dotColors: Record<Tone, string> = {
    neutral: 'bg-slate-400',
    success: 'bg-emerald-500',
    error: 'bg-rose-500',
    warning: 'bg-amber-500',
    brand: 'bg-brand-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
        tones[tone],
        className
      )}
    >
      {dot ? (
        <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', dotColors[tone])} />
      ) : null}
      {children}
    </span>
  );
}
