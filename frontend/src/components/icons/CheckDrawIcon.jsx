import React from 'react';
import { cn } from '../../lib/utils.js';

export function CheckDrawIcon({ className = 'h-5 w-5', withCircle = true, isActive = false, ...props }) {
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
      {withCircle ? <circle cx="12" cy="12" r="9" /> : null}
      <path
        d={withCircle ? 'm8.3 12.4 2.5 2.5 5-5.2' : 'M5 13l4 4L19 7'}
        className="ico-check-path"
        strokeWidth={withCircle ? '2.1' : '2.6'}
      />
    </svg>
  );
}
