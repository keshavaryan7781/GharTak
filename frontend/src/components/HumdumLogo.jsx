import React, { useId } from 'react';
import { cn } from '../lib/utils.js';

// H, U, M, D, U, M: the first letters are drawn bold.
const FULL_FORM = [['H', 'ealth '], ['U', 'nderstanding in '], ['M', 'other-tongue, for '], ['D', 'octors and '], ['U', 'nderserved '], ['M', 'igrants']];

const SIZES = {
  sm: { mark: 'h-9 w-9', title: 'text-lg' },
  md: { mark: 'h-11 w-11', title: 'text-xl' },
  lg: { mark: 'h-16 w-16', title: 'text-4xl' },
};

/** Two people side by side, hand in hand, make the letter H inside one speech bubble. */
export function HumdumLogo({
  size = 'md',
  showFullForm = false,
  compact = false, // small phones: picture only, so the header buttons fit
  className,
}) {
  const s = SIZES[size];
  const gradientId = useId();

  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      {compact ? <span className="sr-only">HUMDUM</span> : null}
      <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={cn('shrink-0', s.mark)} aria-hidden="true">
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14B8A6" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
        <path d="M14 3H34A11 11 0 0 1 45 14V29A11 11 0 0 1 34 40H21L12.5 46.2C11.6 46.9 10.4 46.2 10.5 45.1L11 39.6A11 11 0 0 1 3 29V14A11 11 0 0 1 14 3Z" fill={`url(#${gradientId})`} />
        <path d="M16.5 19.5V31.5M31.5 19.5V31.5" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <path d="M16.5 23.5Q24 30 31.5 23.5" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <circle cx="16.5" cy="11.8" r="3.3" fill="#fff" />
        <circle cx="31.5" cy="11.8" r="3.3" fill="#FCD34D" />
      </svg>
      <div className={compact ? 'hidden min-[28rem]:block' : undefined}>
        <span className={cn('block font-bold leading-none tracking-tight text-slate-900 dark:text-slate-100', s.title)}>
          HUM<span className="text-teal-700 dark:text-teal-400">DUM</span>
        </span>
        {showFullForm ? (
          <span lang="en" className="mt-2 block max-w-sm text-sm leading-snug text-slate-600 dark:text-slate-400">
            {FULL_FORM.map(([initial, rest]) => (
              <React.Fragment key={rest}>
                <b className="font-bold text-teal-700 dark:text-teal-400">{initial}</b>
                {rest}
              </React.Fragment>
            ))}
          </span>
        ) : null}
      </div>
    </div>
  );
}
