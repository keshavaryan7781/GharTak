import React from 'react';
import { cn } from '../../lib/utils.js';

export function LogoutDoorIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <g className="ico-logout-arrow">
        <line x1="10" y1="12" x2="20" y2="12" />
        <path d="m16 7 5 5-5 5" />
      </g>
    </svg>
  );
}
