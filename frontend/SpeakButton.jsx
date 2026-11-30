import React from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useSpeechOut } from '../hooks/useSpeechOut.js';
import { cn } from '../lib/utils.js';

/**
 * 48px+ Play/Stop voice playback button with active Mint Wash state and large-text fallback.
 */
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
}) {
  const { speak, stop, isSpeaking, speakingId, fallbackCaption } = useSpeechOut();
  const isActive = isSpeaking && speakingId === id;

  const handleClick = () => {
    speak(text, {
      lang,
      id,
      onStart: onPlayStart,
    });
  };

  const sizeClass =
    size === 'compact'
      ? 'min-h-11 px-3.5 py-2 text-sm'
      : 'min-h-12 px-5 py-3 text-base sm:text-lg';

  const variantClass = isActive
    ? 'bg-teal-50 text-teal-900 border-teal-700 ring-2 ring-teal-700/20'
    : variant === 'secondary'
      ? 'bg-white text-teal-800 border-teal-200 hover:bg-teal-50'
      : 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800';

  return (
    <div className={cn('inline-flex', className)}>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isActive}
        aria-label={isActive ? stopLabel : playLabel}
        className={cn(
          'inline-flex w-full items-center justify-center gap-2.5 rounded-xl border font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
          sizeClass,
          variantClass
        )}
      >
        {isActive ? (
          <Square className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
        ) : (
          <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
        )}
        <span>{isActive ? stopLabel : playLabel}</span>
      </button>

      {showFallbackText && isActive && fallbackCaption ? (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-3 inset-x-3 z-40 mx-auto max-w-2xl rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 shadow-lg flex items-start justify-between gap-3"
        >
          <p className="text-base sm:text-lg font-medium text-slate-900 indic-text line-clamp-3">
            {fallbackCaption}
          </p>
          <button
            type="button"
            onClick={stop}
            aria-label={stopLabel}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{stopLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
