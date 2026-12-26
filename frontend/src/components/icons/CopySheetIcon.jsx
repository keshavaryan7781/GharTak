import React from 'react';
import { cn } from '../../lib/utils.js';

export function CopySheetIcon({ className = 'h-5 w-5', isCopied = false, isActive = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('overflow-visible shrink-0', (isActive || isCopied) && 'icon-active', className)}
      {...props}
    >
      {isCopied ? (
        <path d="M5 13l4 4L19 7" className="ico-check-path" strokeWidth="2.6" />
      ) : (
        <>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          <rect x="9" y="9" width="12" height="12" rx="2" className="ico-copy-front" />
        </>
      )}
    </svg>
  );
}
