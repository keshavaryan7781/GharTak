import React, { useId } from 'react';
import { cn } from '../../lib/utils.js';

export function ThemeMorphIcon({ className = 'h-5 w-5', isDark = false, isActive = false, ...props }) {
  const maskId = `theme-mask-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('overflow-visible shrink-0', (isActive || isDark) && 'icon-active', className)}
      {...props}
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <circle
            cx={isDark ? '15.5' : '25'}
            cy={isDark ? '8.5' : '2'}
            r="6"
            fill="black"
            className="ico-theme-mask-circle"
          />
        </mask>
      </defs>
      <circle
        cx="12"
        cy="12"
        r={isDark ? '7.5' : '4.5'}
        fill="currentColor"
        stroke="none"
        mask={`url(#${maskId})`}
        className="ico-theme-core"
      />
      <g
        className="ico-theme-rays"
        style={{
          transform: isDark ? 'rotate(45deg) scale(0)' : 'rotate(0deg) scale(1)',
          opacity: isDark ? 0 : 1,
        }}
      >
        <line x1="12" y1="2.5" x2="12" y2="4.5" />
        <line x1="12" y1="19.5" x2="12" y2="21.5" />
        <line x1="2.5" y1="12" x2="4.5" y2="12" />
        <line x1="19.5" y1="12" x2="21.5" y2="12" />
        <line x1="5.3" y1="5.3" x2="6.7" y2="6.7" />
        <line x1="17.3" y1="17.3" x2="18.7" y2="18.7" />
        <line x1="5.3" y1="18.7" x2="6.7" y2="17.3" />
        <line x1="17.3" y1="6.7" x2="18.7" y2="5.3" />
      </g>
    </svg>
  );
}
