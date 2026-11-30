import React from 'react';
import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { mapApiError } from '../utils/clinicalLogic.js';
import { cn } from '../lib/utils.js';

/**
 * Maps backend HTTP errors (404 DOCTOR_CODE_NOT_FOUND, 409 INVALID_STATUS,
 * 422 PLAN_MISMATCH, 502 AI_OUTPUT_INVALID, 504 AI_TIMEOUT) into clear clinical messages.
 */
export function ErrorAlert({ error, onRetry, className }) {
  if (!error) return null;

  const mapped = error.mapped || mapApiError(error);
  const isBlocker = mapped.severity === 'blocker' || mapped.severity === 'error';

  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border p-4',
        isBlocker
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-amber-200 bg-amber-50 text-amber-900',
        className
      )}
    >
      <div className="flex items-start gap-3">
        {isBlocker ? (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
        )}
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
                  'inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  isBlocker
                    ? 'border-red-300 bg-white text-red-800 hover:bg-red-100'
                    : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
                )}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
