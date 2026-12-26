import React from 'react';
import { Check } from 'lucide-react';
import { useUiLang } from '../store/useLangStore.js';
import { cn } from '../lib/utils.js';

const STEPS = [
  { key: 'story', label: 'storyTitle' },
  { key: 'waiting', label: 'waitingTitle' },
  { key: 'plan', label: 'planTitle' },
  { key: 'documents', label: 'docsTitle' },
];

export function StepProgress({ currentStep = 'story', className }) {
  const { t } = useUiLang();
  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === currentStep)
  );

  return (
    <nav
      aria-label="Visit progress"
      className={cn(
        'no-print rounded-2xl border border-slate-200/80 bg-white px-3 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <ol className="flex items-center justify-between gap-1 sm:gap-2">
        {STEPS.map((step, idx) => {
          const completed = idx < activeIdx;
          const active = idx === activeIdx;

          return (
            <li key={step.key} className="flex flex-1 items-center gap-1.5 sm:gap-2 min-w-0 last:flex-none">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold font-mono transition-all duration-300 ease-out motion-reduce:transition-none',
                    completed
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                      : active
                        ? 'border-2 border-teal-700 bg-teal-50 text-teal-800 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-400/25'
                        : 'border border-slate-300 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                  )}
                >
                  {completed ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" /> : idx + 1}
                </span>
              </div>
              {idx < STEPS.length - 1 ? (
                <div
                  aria-hidden="true"
                  className={cn(
                    'h-0.5 flex-1 rounded-full transition-all duration-300 ease-out motion-reduce:transition-none',
                    idx < activeIdx
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-slate-200 dark:bg-slate-800'
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-center text-sm font-semibold text-teal-800 dark:text-teal-300 indic-text">
        {activeIdx + 1}/{STEPS.length} · {t[STEPS[activeIdx].label]}
      </p>
    </nav>
  );
}
