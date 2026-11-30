import { useCallback, useEffect, useRef } from 'react';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { resolveSpeechLocale } from '../utils/clinicalLogic.js';

/**
 * Browser speech synthesis wrapper supporting bn-IN, hi-IN, en-IN
 * with graceful large-text visual fallback when native voices are unavailable.
 */
export function useSpeechOut() {
  const isSpeaking = useVisitUIStore((s) => s.isSpeaking);
  const speakingId = useVisitUIStore((s) => s.speakingId);
  const fallbackCaption = useVisitUIStore((s) => s.fallbackCaption);
  const setSpeaking = useVisitUIStore((s) => s.setSpeaking);
  const fallbackTimerRef = useRef(null);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearFallbackTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors in restricted environments
      }
    }
    setSpeaking(false, null, '');
  }, [clearFallbackTimer, setSpeaking]);

  const speak = useCallback(
    (text, { lang = 'bn-IN', id = 'default', onStart } = {}) => {
      const content = String(text || '').trim();
      if (!content) return;

      // Toggle off if already speaking this exact block
      if (isSpeaking && speakingId === id) {
        stop();
        return;
      }

      stop();
      if (typeof onStart === 'function') {
        onStart();
      }

      const locale = resolveSpeechLocale(lang);
      const hasSpeechApi =
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        typeof window.SpeechSynthesisUtterance !== 'undefined';

      if (!hasSpeechApi) {
        setSpeaking(true, id, content);
        fallbackTimerRef.current = setTimeout(() => {
          setSpeaking(false, null, '');
        }, Math.min(12000, Math.max(4000, content.length * 65)));
        return;
      }

      try {
        const utterance = new window.SpeechSynthesisUtterance(content);
        utterance.lang = locale;
        utterance.rate = 0.92;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices() || [];
        const langPrefix = locale.split('-')[0].toLowerCase();
        const matchingVoice =
          voices.find((v) => v.lang?.toLowerCase() === locale.toLowerCase()) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix));

        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        // Always show large-text caption if no native voice is installed so patient can read along
        const caption = matchingVoice ? '' : content;

        utterance.onstart = () => {
          setSpeaking(true, id, caption);
        };
        utterance.onend = () => {
          clearFallbackTimer();
          setSpeaking(false, null, '');
        };
        utterance.onerror = () => {
          clearFallbackTimer();
          setSpeaking(false, null, '');
        };

        setSpeaking(true, id, caption);
        window.speechSynthesis.speak(utterance);

        // Safety timer in case headless/mobile browsers don't fire onend
        fallbackTimerRef.current = setTimeout(() => {
          if (useVisitUIStore.getState().speakingId === id) {
            setSpeaking(false, null, '');
          }
        }, Math.min(16000, Math.max(4500, content.length * 80)));
      } catch {
        setSpeaking(true, id, content);
        fallbackTimerRef.current = setTimeout(() => {
          setSpeaking(false, null, '');
        }, 5000);
      }
    },
    [clearFallbackTimer, isSpeaking, setSpeaking, speakingId, stop]
  );

  useEffect(() => {
    return () => {
      clearFallbackTimer();
    };
  }, [clearFallbackTimer]);

  return {
    speak,
    stop,
    isSpeaking,
    speakingId,
    fallbackCaption,
  };
}
