import React, { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { cn } from '../lib/utils.js';

/**
 * High-contrast focusable textarea optimized for voice dictation and touch input.
 * Switches to Mint Wash tint (#F0FDFA) with Calm Clinical Teal focus ring when active.
 */
export function VoiceTextarea({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
  rows = 5,
  autoFocus = false,
  indic = false,
  large = true,
  disabled = false,
  className,
  ...props
}) {
  const textareaRef = useRef(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div className="space-y-2">
      {label ? (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <label
            htmlFor={id}
            className={cn(
              'font-semibold text-slate-900',
              large ? 'text-lg' : 'text-sm',
              indic && 'indic-text'
            )}
          >
            {label}
          </label>
          <span className="inline-flex h-5 items-center gap-1.5 text-xs font-medium text-teal-800 whitespace-nowrap shrink-0">
            <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{focused ? 'Listening / ready for input' : 'Tap box to speak or type'}</span>
          </span>
        </div>
      ) : null}

      <div
        className={cn(
          'rounded-2xl border transition-colors duration-150',
          focused
            ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-700/20'
            : 'border-slate-300 bg-white hover:border-slate-400',
          disabled && 'bg-slate-100 opacity-75'
        )}
      >
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'w-full resize-y rounded-2xl bg-transparent p-4 text-slate-900 placeholder:text-slate-400 focus:outline-none',
            large ? 'text-lg leading-relaxed' : 'text-sm leading-relaxed',
            indic && 'indic-text',
            className
          )}
          {...props}
        />
      </div>

      {hint ? (
        <p className={cn('text-sm text-slate-600', indic && 'indic-text')}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
