import React, { useState } from 'react';
import { ChevronFlipIcon, HelpBookIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

export function HowToUseCard({
  title,
  steps = [],
  defaultOpen = false,
  indic = false,
  className,
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (!steps.length) return null;

  return (
    <section
      aria-label={title}
      className={cn(
        'rounded-2xl border border-teal-200/80 bg-teal-50/50 dark:border-teal-900/70 dark:bg-teal-950/30 transition-colors duration-150',
        className
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full min-h-12 items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
      >
        <span className="inline-flex items-center gap-2 text-sm sm:text-base font-semibold text-teal-900 dark:text-teal-200">
          <HelpBookIcon className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-teal-700 dark:text-teal-400" isActive={open} />
          <span className={cn(indic && 'indic-text')}>{title}</span>
        </span>
        <ChevronFlipIcon
          isOpen={open}
          className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
        />
      </button>

      {open ? (
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-teal-200/70 dark:border-teal-900/70 px-4 py-4">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <li
                key={idx}
                className="group flex items-start gap-3 rounded-xl border border-white/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-900/80"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-xs font-bold font-mono text-white dark:bg-teal-600">
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" /> : null}
                    <span>{step.title}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}
