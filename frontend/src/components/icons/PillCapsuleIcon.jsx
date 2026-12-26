import React from 'react';
import { cn } from '../../lib/utils.js';

export function PillCapsuleIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <g className="ico-pill-body">
        <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
        <line x1="8.5" y1="8.5" x2="15.5" y2="15.5" />
        <line x1="12.5" y1="6.5" x2="17.5" y2="11.5" className="ico-pill-glint" strokeWidth="1.75" />
      </g>
    </svg>
  );
}
