import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { LoaderCircle, Square, TextCursorInput, X } from 'lucide-react';
import { getSampleWords } from '../api/endpoints.js';
import { useSpeechIn } from '../hooks/useSpeechIn.js';
import { useAiAccessStore } from '../store/useAiAccessStore.js';
import { MicWaveIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';
import { getPatientStrings } from '../utils/clinicalLogic.js';

// Spoken words are added after what is already in the box, so a story can be told in parts.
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
  sampleWords, // (words) => the sample text for this box; shown instead of the mic in a sample visit
  className,
  ...props
}) {
  const textareaRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const t = getPatientStrings(lang);

  const mic = useSpeechIn((text) => {
    const before = (textareaRef.current?.value || '').trim();
    onChange({ target: { value: before ? `${before} ${text}` : text } });
  });
  const sampleVisit = useAiAccessStore((s) => s.mode === 'sample') && Boolean(sampleWords);
  const fillSample = useMutation({
    mutationFn: getSampleWords,
    onSuccess: (words) => onChange({ target: { value: sampleWords(words) } }),
  });
  const recording = mic.status === 'recording';
  const writing = mic.status === 'writing';

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div className="group space-y-2.5">
      {label ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={id}
            className={cn(
              'font-semibold text-slate-900 dark:text-slate-100',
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
        onClick={sampleVisit ? () => fillSample.mutate() : recording ? mic.stop : mic.start}
        disabled={disabled || writing || fillSample.isPending}
        className={cn(
          'group inline-flex w-full items-center justify-center gap-3 rounded-2xl font-semibold text-white transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 disabled:cursor-wait disabled:opacity-70 disabled:active:scale-100',
          large ? 'min-h-16 px-5 py-4 text-xl' : 'min-h-12 px-4 py-2.5 text-base sm:w-auto',
          recording
            ? 'bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500'
            : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500',
          indic && 'indic-text'
        )}
      >
        {sampleVisit ? (
          <TextCursorInput className="h-6 w-6 shrink-0" aria-hidden="true" />
        ) : writing ? (
          <LoaderCircle className="h-6 w-6 shrink-0 animate-spin" aria-hidden="true" />
        ) : recording ? (
          <Square className="h-5 w-5 shrink-0 animate-pulse fill-current" aria-hidden="true" />
        ) : (
          <MicWaveIcon isActive={focused} className="h-6 w-6 shrink-0" />
        )}
        <span aria-live="polite">{sampleVisit ? 'Use the sample words' : writing ? t.micWriting : recording ? t.micStop : t.micStart}</span>
      </button>
      {fillSample.isError ? (
        <p role="alert" className="text-base font-medium text-red-800 dark:text-red-300">{fillSample.error.message}</p>
      ) : null}
      {mic.error ? (
        <p role="alert" className={cn('text-base font-medium text-red-800 dark:text-red-300', indic && 'indic-text')}>
          {t[mic.error]}
        </p>
      ) : null}

      <div
        className={cn(
          'rounded-2xl border transition-all duration-200 ease-out motion-reduce:transition-none',
          focused || recording
            ? 'border-teal-400 bg-teal-50 ring-2 ring-teal-500/20 dark:border-teal-500 dark:bg-teal-950/60 dark:ring-teal-400/25'
            : 'border-slate-300 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600',
          disabled && 'bg-slate-100 dark:bg-slate-800 opacity-75'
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
            'w-full resize-y rounded-t-2xl bg-transparent p-4 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-50 dark:placeholder:text-slate-500',
            large ? 'text-lg leading-relaxed' : 'text-sm leading-relaxed',
            indic && 'indic-text',
            className
          )}
          {...props}
        />
        <div className="flex items-center justify-end gap-2 border-t border-slate-200/70 dark:border-slate-800/80 px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400">
          {!disabled ? (
            <button
              type="button"
              onClick={() => {
                onChange({ target: { value: '' } });
                textareaRef.current?.focus();
              }}
              tabIndex={value ? 0 : -1}
              aria-hidden={!value}
              aria-label="Clear"
              className={cn(
                'inline-flex min-h-10 min-w-10 justify-center items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-all duration-150 ease-out active:scale-95 motion-reduce:transition-none cursor-pointer',
                value ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              )}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {hint ? (
        <p className={cn('text-sm text-slate-600 dark:text-slate-400', indic && 'indic-text')}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
