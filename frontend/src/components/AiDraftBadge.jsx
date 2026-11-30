import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '../lib/utils.js';

/**
 * Explicit clinical verification badge rendered on every AI-generated block.
 */
export function AiDraftBadge({ className, label = 'AI draft — verify' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0',
        className
      )}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
