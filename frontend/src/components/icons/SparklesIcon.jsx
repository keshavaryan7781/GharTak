import React from 'react';
import { cn } from '../../lib/utils.js';

export function SparklesIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
        d="M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7L11 3Z"
        className="ico-sparkle-main"
      />
      <path
        d="M19 3v3M17.5 4.5h3"
        className="ico-sparkle-sm-1"
      />
      <path
        d="M18.5 16v3.5M16.75 17.75h3.5"
        className="ico-sparkle-sm-2"
      />
    </svg>
  );
}
