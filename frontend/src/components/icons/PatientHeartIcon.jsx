import React from 'react';
import { cn } from '../../lib/utils.js';

export function PatientHeartIcon({ className = 'h-5 w-5', isActive = false, ...props }) {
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
      <circle cx="9.5" cy="8" r="3.5" className="ico-patient-head" />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 6-5.5 1.8 0 3.4.7 4.5 1.8" />
      <path
        d="M17.5 10.6c-.8-.9-2.2-.9-2.9.1-.6.9-.3 2.1.6 2.9l2.3 2 2.3-2c.9-.8 1.2-2 .6-2.9-.7-1-2.1-1-2.9-.1Z"
        className="ico-patient-heart fill-current/20"
      />
    </svg>
  );
}
