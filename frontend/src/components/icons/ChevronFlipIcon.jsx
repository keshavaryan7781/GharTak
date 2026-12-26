import React from 'react';
import { cn } from '../../lib/utils.js';

export function ChevronFlipIcon({ className = 'h-5 w-5', isOpen = false, isActive = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        'overflow-visible shrink-0',
        (isActive || isOpen) && 'ico-chevron-open',
        className
      )}
      {...props}
    >
      <path d="m6 9 6 6 6-6" className="ico-chevron-path" />
    </svg>
  );
}
