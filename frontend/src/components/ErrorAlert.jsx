import React from 'react';
import { mapApiError } from '../utils/clinicalLogic.js';
import { AlertTriangleShakeIcon, RefreshSpinIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

export function ErrorAlert({ error, onRetry, className }) {
  if (!error) return null;

  const mapped = error.mapped || mapApiError(error);
  const isBlocker = mapped.severity === 'blocker' || mapped.severity === 'error';

  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border p-4 transition-colors duration-150 motion-safe:animate-shake',
        isBlocker
          ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200'
          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangleShakeIcon
          isActive={isBlocker}
          className={cn(
            'mt-0.5 h-5 w-5 shrink-0',
            isBlocker ? 'text-red-700 dark:text-red-300' : 'text-amber-800 dark:text-amber-300'
          )}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold">{mapped.title}</h3>
            {mapped.code ? (
              <span className="font-mono text-xs opacity-80">{mapped.code}</span>
            ) : null}
          </div>
          <p className="text-sm leading-relaxed">{mapped.message}</p>
          {onRetry && mapped.retryable ? (
            <div className="pt-2">
              <button
                type="button"
                onClick={onRetry}
                className={cn(
                  'group inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                  isBlocker
                    ? 'border-red-300 bg-white text-red-800 hover:bg-red-100 dark:border-red-700 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-950'
                    : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950'
                )}
              >
                <RefreshSpinIcon className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
