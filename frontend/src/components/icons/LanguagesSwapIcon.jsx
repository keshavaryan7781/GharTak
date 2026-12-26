import React from 'react';
import { cn } from '../../lib/utils.js';

export function LanguagesSwapIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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

      <g className="ico-lang-a">
        <path d="M4 6h8" />
        <path d="M8 4v2" />
        <path d="M10.5 6c-.5 3.8-2.8 6.4-5.5 7.5" />
        <path d="M5.5 9c1.2 1.8 3 3.2 5 4" />
      </g>

      <g className="ico-lang-b">
        <path d="M13 20l3.5-9 3.5 9" />
        <path d="M14.3 17h4.4" />
      </g>
    </svg>
  );
}
