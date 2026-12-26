import React from 'react';
import { cn } from '../../lib/utils.js';

export function RefreshSpinIcon({ className = 'h-5 w-5', isLoading = false, isActive = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('overflow-visible shrink-0', (isActive || isLoading) && 'icon-active', className)}
      {...props}
    >
      <g className="ico-refresh-arcs">
        <path d="M21 12a9 9 0 0 0-15.4-6.4L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 15.4 6.4L21 16" />
        <path d="M21 21v-5h-5" />
      </g>
    </svg>
  );
}
