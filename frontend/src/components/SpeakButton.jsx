import React from 'react';
import { Square } from 'lucide-react';
import { useSpeechOut } from '../hooks/useSpeechOut.js';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { haptic } from '../utils/haptics.js';
import { SpeakerPulseIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

export function SpeakButton({
  text,
  lang = 'bn-IN',
  id = 'speak-block',
  playLabel = 'Play Audio',
  stopLabel = 'Stop Audio',
  variant = 'primary',
  size = 'patient',
  onPlayStart,
  className,
  showFallbackText = true,
  showSpeedToggle = false,
}) {
  const { speak, stop, isSpeaking, speakingId, fallbackCaption } = useSpeechOut();
  const speechRate = useVisitUIStore((s) => s.speechRate);
  const toggleSpeechRate = useVisitUIStore((s) => s.toggleSpeechRate);
  const isActive = isSpeaking && speakingId === id;

  const handleClick = () => {
    haptic(15);
    speak(text, {
      lang,
      id,
      onStart: onPlayStart,
    });
  };

  const sizeClass =
    size === 'compact'
      ? 'min-h-10 px-3.5 py-2 text-sm'
      : 'min-h-12 px-5 py-3 text-base sm:text-lg';

  const variantClass = isActive
    ? 'bg-teal-50 text-teal-900 border-teal-400 ring-2 ring-teal-500/20 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-500 dark:ring-teal-400/25'
    : variant === 'secondary'
      ? 'bg-white text-teal-800 border-teal-200 hover:bg-teal-50 dark:bg-slate-900 dark:text-teal-300 dark:border-teal-800 dark:hover:bg-teal-950/50'
      : 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:border-teal-600 dark:hover:bg-teal-500';

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isActive}
        aria-label={isActive ? stopLabel : playLabel}
        className={cn(
          'group inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl border font-semibold sm:whitespace-nowrap sm:shrink-0 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400',
          sizeClass,
          variantClass
        )}
      >
        {isActive ? (
          <>
            <span className="inline-flex h-4 items-end gap-0.5 shrink-0" aria-hidden="true">
              <span className="h-3.5 w-1 rounded-full bg-teal-600 dark:bg-teal-300 motion-safe:animate-soundbar-1" />
              <span className="h-4 w-1 rounded-full bg-teal-600 dark:bg-teal-300 motion-safe:animate-soundbar-2" />
              <span className="h-2.5 w-1 rounded-full bg-teal-600 dark:bg-teal-300 motion-safe:animate-soundbar-3" />
            </span>
            <SpeakerPulseIcon isPlaying className="h-4 w-4 shrink-0" />
            <Square className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
          </>
        ) : (
          <SpeakerPulseIcon className="h-5 w-5 shrink-0" />
        )}
        <span>{isActive ? stopLabel : playLabel}</span>
      </button>

      {showSpeedToggle ? (
        <button
          type="button"
          onClick={() => {
            haptic(15);
            toggleSpeechRate();
          }}
          aria-label={speechRate === 0.85 ? 'Speech speed slow, switch to normal' : 'Speech speed normal, switch to slow'}
          title={speechRate === 0.85 ? 'Slow voice (0.85x)' : 'Normal voice (1.0x)'}
          className={cn(
            'inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap shrink-0 cursor-pointer',
            size === 'compact' ? 'min-h-10' : 'min-h-12'
          )}
        >
          {speechRate === 0.85 ? '0.85×' : '1.0×'}
        </button>
      ) : null}

      {showFallbackText && isActive && fallbackCaption ? (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-3 inset-x-3 z-40 mx-auto max-w-2xl rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 shadow-lg flex items-start justify-between gap-3 dark:border-teal-700 dark:bg-slate-900"
        >
          <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-50 indic-text line-clamp-3">
            {fallbackCaption}
          </p>
          <button
            type="button"
            onClick={stop}
            aria-label={stopLabel}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 dark:border-teal-700 dark:bg-slate-800 dark:text-teal-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{stopLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
