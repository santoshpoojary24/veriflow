import React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton-shimmer rounded-lg', className)} />;
}

export function TableSkeleton({ rows = 4, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-slate-200/70 dark:divide-white/6" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-4 px-5 py-3.5">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <Skeleton
              key={cIdx}
              className={cn(
                'h-3.5',
                cIdx === 0 ? 'w-28' : cIdx === cols - 1 ? 'ml-auto w-20' : 'w-24'
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
