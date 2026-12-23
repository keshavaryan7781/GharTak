import { useCallback, useEffect, useRef } from 'react';
import { speak as fetchSpeech } from '../api/endpoints.js';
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

// One shared player for voices made by the server.
const player = typeof Audio === 'undefined' ? null : new Audio();
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
const spoken = new Map(); // text -> blob address, so replays cost nothing

async function serverSpeech(text) {
  if (!spoken.has(text)) spoken.set(text, URL.createObjectURL(await fetchSpeech(text)));
  return spoken.get(text);
}

/**
 * Reads text aloud: the device's own voice if it has one for the language (free, instant),
 * otherwise a voice made by the server, otherwise a notice with the text left on screen.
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
    player?.pause();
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

      const isCurrent = () => useVisitUIStore.getState().speakingId === id;

      // Phones allow sound only from a tap. Starting the player now keeps it allowed when the voice arrives.
      if (player) {
        player.onended = null; // the end of the silence is not the end of the sentence
        player.src = SILENCE;
        player.play().catch(() => {});
      }

      setSpeaking(true, id, '');
      (hasSpeechApi ? loadVoices() : Promise.resolve([]))
        .then((voices) => {
          if (!isCurrent()) return; // stopped while voices were loading
          const langPrefix = locale.split('-')[0].toLowerCase();
          const voice =
            voices.find((v) => v.lang?.toLowerCase().replace('_', '-') === locale.toLowerCase()) ||
            voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix));

          if (!voice) {
            // Never let a wrong-language voice read it: ask the server for a voice, or show a notice.
            return serverSpeech(content)
              .then((url) => {
                if (!isCurrent()) return undefined;
                player.onended = () => setSpeaking(false, null, '');
                player.src = url;
                return player.play();
              })
              .catch(() => {
                if (!isCurrent()) return;
                setSpeaking(true, id, getPatientStrings(langPrefix).noVoice);
                fallbackTimerRef.current = setTimeout(() => setSpeaking(false, null, ''), 7000);
              });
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
            if (isCurrent()) setSpeaking(false, null, '');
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
