import React from 'react';
import { cn } from '../../lib/utils.js';

export function PrinterSlideIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('overflow-visible shrink-0', isActive && 'icon-active', className)}
      {...props}
    >
      <path d="M7 9V3h10v6" />
      <path d="M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <g className="ico-print-sheet">
        <rect x="7" y="13.5" width="10" height="7" rx="1" fill="currentColor" fillOpacity="0.06" />
        <line x1="9.5" y1="16" x2="14.5" y2="16" className="ico-print-line" strokeWidth="1.6" />
        <line x1="9.5" y1="18.3" x2="13.5" y2="18.3" className="ico-print-line" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
