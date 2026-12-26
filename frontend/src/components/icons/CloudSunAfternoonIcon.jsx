import React from 'react';
import { cn } from '../../lib/utils.js';

export function CloudSunAfternoonIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <g className="ico-cloud-sun">
        <circle cx="10" cy="9" r="3" />
        <line x1="10" y1="3" x2="10" y2="4.2" />
        <line x1="5.7" y1="4.7" x2="6.6" y2="5.6" />
        <line x1="14.3" y1="4.7" x2="13.4" y2="5.6" />
        <line x1="4" y1="9" x2="5.2" y2="9" />
      </g>
      <path
        d="M9.5 19h8.2a3.3 3.3 0 0 0 .3-6.58A4.8 4.8 0 0 0 8.9 11.4 3.8 3.8 0 0 0 9.5 19Z"
        className="ico-cloud-fg"
      />
    </svg>
  );
}
