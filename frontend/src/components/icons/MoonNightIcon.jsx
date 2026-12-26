import React from 'react';
import { cn } from '../../lib/utils.js';

export function MoonNightIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z"
        className="ico-moon-crescent"
      />
      <path d="M16.5 4v2.5M15.25 5.25h2.5" className="ico-moon-star-1" strokeWidth="1.6" />
      <path d="M20 8.5v2M19 9.5h2" className="ico-moon-star-2" strokeWidth="1.6" />
    </svg>
  );
}
