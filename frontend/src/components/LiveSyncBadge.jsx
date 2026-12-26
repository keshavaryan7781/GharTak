import React from 'react';
import { cn } from '../lib/utils.js';

export function LiveSyncBadge({ label = 'Live · updates every 3s', className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap shrink-0',
        className
      )}
    >
      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
