import React from 'react';
import { cn } from '../../lib/utils.js';

export function ShieldSafetyIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
        d="M12 2.5 5 5.5v6c0 4.6 3.1 8.8 7 10 3.9-1.2 7-5.4 7-10v-6l-7-3Z"
        className="ico-shield-frame"
      />
      <path d="m8.8 12.2 2.3 2.3 4.3-4.6" className="ico-shield-check" />
    </svg>
  );
}
