import React from 'react';
import { cn } from '../../lib/utils.js';

export function MicWaveIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <path d="M5.5 8.5a6.5 6.5 0 0 0 0 5" className="ico-mic-wave-l opacity-70" />
      <path d="M18.5 8.5a6.5 6.5 0 0 1 0 5" className="ico-mic-wave-r opacity-70" />
      <rect x="9.5" y="3" width="5" height="10" rx="2.5" className="ico-mic-capsule" />
      <path d="M7.5 10.5v1a4.5 4.5 0 0 0 9 0v-1" />
      <line x1="12" y1="16" x2="12" y2="20" />
      <line x1="9" y1="20" x2="15" y2="20" />
    </svg>
  );
}
