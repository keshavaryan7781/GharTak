import React from 'react';
import { cn } from '../lib/utils.js';

export function SkeletonCard({ lines = 3, className }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-4 dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <div className="h-6 w-1/2 rounded-lg bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={cn(
            'h-12 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse',
            idx === lines - 1 ? 'w-3/4' : 'w-full'
          )}
        />
      ))}
    </div>
  );
}
