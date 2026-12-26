import React from 'react';
import { cn } from '../../lib/utils.js';

export function KeyCodeIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <g className="ico-key-body">
        <circle cx="8" cy="15" r="4" />
        <path d="M10.9 12.1 20 3" />
        <path d="M16.5 6.5 19 9" />
        <path d="M14 9l2 2" />
      </g>
    </svg>
  );
}
