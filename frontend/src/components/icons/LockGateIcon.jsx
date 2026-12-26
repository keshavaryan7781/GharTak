import React from 'react';
import { cn } from '../../lib/utils.js';

export function LockGateIcon({ className = 'h-5 w-5', isUnlocked = false, isActive = false, ...props }) {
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
        isActive && 'icon-active',
        isUnlocked && 'ico-lock-unlocked',
        className
      )}
      {...props}
    >
      <g className={cn(!isUnlocked && 'ico-lock-closed')}>
        <path d="M8 10V7.2a4 4 0 0 1 8 0V10" className="ico-lock-shackle" />
        <rect x="5" y="10" width="14" height="10" rx="2.2" />
        <circle cx="12" cy="14.6" r="1.2" fill="currentColor" stroke="none" />
        <line x1="12" y1="15.8" x2="12" y2="17.5" />
      </g>
    </svg>
  );
}
