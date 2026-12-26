import React from 'react';
import { cn } from '../../lib/utils.js';

export function SpeakerPulseIcon({ className = 'h-5 w-5', isActive = false, isPlaying = false, ...props }) {
  const active = isActive || isPlaying;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('overflow-visible shrink-0', active && 'icon-active', className)}
      {...props}
    >
      <path d="M11 5 6 9H3v6h3l5 4V5Z" className="ico-speaker-cone" />
      <path d="M15.2 8.8a4.5 4.5 0 0 1 0 6.4" className="ico-speaker-arc-1" />
      <path d="M18.4 6.2a8 8 0 0 1 0 11.6" className="ico-speaker-arc-2" />
    </svg>
  );
}
