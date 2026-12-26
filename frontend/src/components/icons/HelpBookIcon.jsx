import React from 'react';
import { cn } from '../../lib/utils.js';

export function HelpBookIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <path d="M12 7c-1.8-1.8-4.5-2.5-8-2v12.5c3.5-.5 6.2.2 8 2" className="ico-book-left" />
      <path d="M12 7c1.8-1.8 4.5-2.5 8-2v12.5c-3.5-.5-6.2.2-8 2" className="ico-book-right" />
      <line x1="12" y1="7" x2="12" y2="19.5" />
    </svg>
  );
}
