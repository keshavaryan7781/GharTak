import { useCallback, useEffect, useRef } from 'react';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { getPatientStrings, resolveSpeechLocale } from '../utils/clinicalLogic.js';

// Browsers fill the voice list late (Chrome: empty on the first call). Wait for it, at most 1.5 s.
function loadVoices() {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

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

      setSpeaking(true, id, '');
      loadVoices()
        .then((voices) => {
          if (useVisitUIStore.getState().speakingId !== id) return; // stopped while voices were loading
          const langPrefix = locale.split('-')[0].toLowerCase();
          const voice =
            voices.find((v) => v.lang?.toLowerCase().replace('_', '-') === locale.toLowerCase()) ||
            voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix));

          if (!voice) {
            // No voice for this language: never let a wrong-language voice read it. Show a notice instead.
            setSpeaking(true, id, getPatientStrings(langPrefix).noVoice);
            fallbackTimerRef.current = setTimeout(() => setSpeaking(false, null, ''), 7000);
            return;
          }

          const utterance = new window.SpeechSynthesisUtterance(content);
          utterance.lang = voice.lang;
          utterance.voice = voice;
          utterance.rate = 0.92;
          utterance.pitch = 1.0;
          utterance.onend = () => {
            clearFallbackTimer();
            setSpeaking(false, null, '');
          };
          utterance.onerror = utterance.onend;
          window.speechSynthesis.speak(utterance);

          // Safety timer in case headless/mobile browsers don't fire onend
          fallbackTimerRef.current = setTimeout(() => {
            if (useVisitUIStore.getState().speakingId === id) setSpeaking(false, null, '');
          }, Math.min(60000, Math.max(4500, content.length * 90)));
        })
        .catch(() => setSpeaking(false, null, ''));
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
