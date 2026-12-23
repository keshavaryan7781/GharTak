import React, { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Mic, Square } from 'lucide-react';
import { useSpeechIn } from '../hooks/useSpeechIn.js';
import { cn } from '../lib/utils.js';
import { getPatientStrings } from '../utils/clinicalLogic.js';

/**
 * Mic button plus a text box: speak, see the words, correct them by typing if needed.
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
  lang = 'en',
  className,
  ...props
}) {
  const textareaRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const t = getPatientStrings(lang);
  // Spoken words are added after what is already in the box, so a story can be told in parts.
  const mic = useSpeechIn((text) => {
    const before = (textareaRef.current?.value || '').trim();
    onChange({ target: { value: before ? `${before} ${text}` : text } });
  });
  const recording = mic.status === 'recording';
  const writing = mic.status === 'writing';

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
        </div>
      ) : null}

      <button
        type="button"
        onClick={recording ? mic.stop : mic.start}
        disabled={disabled || writing}
        className={cn(
          'inline-flex w-full items-center justify-center gap-3 rounded-2xl font-semibold text-white transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70',
          large ? 'min-h-16 px-5 py-4 text-xl' : 'min-h-12 px-4 py-2.5 text-base sm:w-auto',
          recording ? 'bg-red-700 hover:bg-red-800' : 'bg-teal-700 hover:bg-teal-800',
          indic && 'indic-text'
        )}
      >
        {writing ? (
          <LoaderCircle className="h-6 w-6 shrink-0 animate-spin" aria-hidden="true" />
        ) : recording ? (
          <Square className="h-5 w-5 shrink-0 animate-pulse fill-current" aria-hidden="true" />
        ) : (
          <Mic className="h-6 w-6 shrink-0" aria-hidden="true" />
        )}
        <span aria-live="polite">{writing ? t.micWriting : recording ? t.micStop : t.micStart}</span>
      </button>
      {mic.error ? (
        <p role="alert" className={cn('text-base font-medium text-red-800', indic && 'indic-text')}>
          {t[mic.error]}
        </p>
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
