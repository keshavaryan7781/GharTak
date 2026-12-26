import React from 'react';
import { SparklesIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

export function AiDraftBadge({ className, label = 'AI draft — verify' }) {
  return (
    <span
      className={cn(
        'group inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 whitespace-nowrap shrink-0',
        className
      )}
    >
      <SparklesIcon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
