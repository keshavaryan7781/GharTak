import React from 'react';
import { cn } from '../../lib/utils.js';

export function UsersQueueIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <g className="ico-user-primary">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0" />
      </g>
      <g className="ico-user-secondary opacity-85">
        <path d="M16 5.2a3.2 3.2 0 0 1 0 5.6" />
        <path d="M18.5 14.5a5 5 0 0 1 3 4.8" />
      </g>
    </svg>
  );
}
