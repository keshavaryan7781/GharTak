import React from 'react';
import { cn } from '../../lib/utils.js';

export function AlertTriangleShakeIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <g className="ico-alert-tri">
        <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <line x1="12" y1="9" x2="12" y2="13.5" className="ico-alert-line" />
        <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
