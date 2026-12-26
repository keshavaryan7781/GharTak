import React from 'react';
import { cn } from '../../lib/utils.js';

export function ClockSweepIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="12" x2="12" y2="7" className="ico-clock-minute" />
      <line x1="12" y1="12" x2="15.8" y2="12" className="ico-clock-hour" />
    </svg>
  );
}
