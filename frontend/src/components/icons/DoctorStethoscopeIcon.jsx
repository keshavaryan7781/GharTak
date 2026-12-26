import React from 'react';
import { cn } from '../../lib/utils.js';

export function DoctorStethoscopeIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <path d="M5 4v5a5 5 0 0 0 10 0V4" />
      <line x1="4" y1="4" x2="6" y2="4" />
      <line x1="14" y1="4" x2="16" y2="4" />
      <path d="M10 14v2a4 4 0 0 0 8 0v-3" />
      <g className="ico-steth-chest">
        <circle cx="18" cy="10.5" r="2.5" />
        <circle cx="18" cy="10.5" r="0.6" fill="currentColor" stroke="none" className="ico-steth-dot" />
      </g>
    </svg>
  );
}
