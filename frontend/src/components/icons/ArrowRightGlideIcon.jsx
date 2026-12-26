import React from 'react';
import { cn } from '../../lib/utils.js';

export function ArrowRightGlideIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('ico-arrow-r overflow-visible shrink-0', isActive && 'icon-active', className)}
      {...props}
    >
      <line x1="5" y1="12" x2="18" y2="12" className="ico-arrow-shaft" />
      <path d="m13 6 6 6-6 6" className="ico-arrow-head" />
    </svg>
  );
}
