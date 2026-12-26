import { useCallback, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getHealth, speak as fetchSpeech } from '../api/endpoints.js';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { getPatientStrings, speechLocaleForText, splitForSpeech } from '../utils/clinicalLogic.js';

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

const brokenVoices = new Set(); // voices caught skipping words on this device, until the page reloads

/** Best voice first: exact locale, then online voices (on some Macs, Chrome's built-in Hindi voice skips the words). */
function voicesFor(voices, locale) {
  const tag = (v) => String(v.lang || '').toLowerCase().replace('_', '-');
  const wanted = locale.toLowerCase();
  const score = (v) => (tag(v) === wanted ? 2 : 0) + (v.localService ? 0 : 1);
  return voices
    .filter((v) => tag(v).split('-')[0] === wanted.split('-')[0] && !brokenVoices.has(v.voiceURI))
    .sort((a, b) => score(b) - score(a));
}

// One shared player for voices made by the server.
const player = typeof Audio === 'undefined' ? null : new Audio();
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let latestRun = 0; // each tap is a new run, so a late 'end' from an earlier tap is ignored
const spoken = new Map(); // language + text -> blob address, so replays cost nothing

async function serverSpeech(text, locale) {
  const key = `${locale} ${text}`;
  if (!spoken.has(key)) spoken.set(key, URL.createObjectURL(await fetchSpeech(text, locale)));
  return spoken.get(key);
}

/**
 * Reads text aloud. Languages the server speaks well (voiceLanguages) sound the same on every device: the server
 * goes first, the device's own voice is the backup. Other languages: the device first, then the server.
 * Nothing works: a notice, with the text left on screen.
 */
export function useSpeechOut() {
  const isSpeaking = useVisitUIStore((s) => s.isSpeaking);
  const speakingId = useVisitUIStore((s) => s.speakingId);
  const fallbackCaption = useVisitUIStore((s) => s.fallbackCaption);
  const setSpeaking = useVisitUIStore((s) => s.setSpeaking);
  const fallbackTimerRef = useRef(null);
  const { data: health } = useQuery({ queryKey: ['health'], queryFn: getHealth, staleTime: 60_000, retry: 1 });
  const voiceLanguages = health?.voiceLanguages;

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
        // Cancelling when idle can make Chrome drop the next sentence.
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) window.speechSynthesis.cancel();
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

      const locale = speechLocaleForText(content, lang);
      const hasSpeechApi =
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        typeof window.SpeechSynthesisUtterance !== 'undefined';

      const run = ++latestRun;
      const isCurrent = () => run === latestRun && useVisitUIStore.getState().speakingId === id;

      // Phones allow sound only from a tap. Starting the player now keeps it allowed when the voice arrives.
      if (player) {
        player.onended = null; // the end of the silence is not the end of the sentence
        player.src = SILENCE;
        player.play().catch(() => {});
      }

      setSpeaking(true, id, '');
      (hasSpeechApi ? loadVoices() : Promise.resolve([]))
        .then((allVoices) => {
          if (!isCurrent()) return; // stopped while voices were loading
          const langPrefix = locale.split('-')[0].toLowerCase();
          const showNotice = () => {
            setSpeaking(true, id, getPatientStrings(langPrefix).noVoice);
            fallbackTimerRef.current = setTimeout(() => setSpeaking(false, null, ''), 7000);
          };
          const playServerVoice = (onFail) =>
            serverSpeech(content, locale)
              .then((url) => {
                if (!isCurrent()) return undefined;
                player.onended = () => setSpeaking(false, null, '');
                player.src = url;
                player.playbackRate = useVisitUIStore.getState().speechRate;
                return player.play();
              })
              .catch(() => {
                if (isCurrent()) onFail();
              });

          const serverFirst = Boolean(voiceLanguages?.includes(langPrefix));
          const voices = voicesFor(allVoices, locale);
          const pieces = splitForSpeech(content);

          // Try each device voice in turn, never a wrong-language one. None left: the server, unless it has just failed.
          const tryVoice = (v) => {
            const voice = voices[v];
            if (!voice) {
              if (serverFirst) showNotice();
              else playServerVoice(showNotice);
              return;
            }
            // Online voices can stop partway through long text, so they get one short sentence at a time.
            const parts = voice.localService ? [content] : pieces;

            const sayPart = (n) => {
              const part = parts[n];
              const utterance = new window.SpeechSynthesisUtterance(part);
              utterance.lang = voice.lang;
              utterance.voice = voice;
              utterance.rate = useVisitUIStore.getState().speechRate < 1 ? 0.8 : 0.92;
              let startedAt = null;
              let done = false;
              const finish = (failed) => {
                if (done || !isCurrent()) return;
                done = true;
                clearFallbackTimer();
                if (failed) {
                  if (window.speechSynthesis.speaking) window.speechSynthesis.cancel(); // don't queue behind a stuck voice
                  tryVoice(v + 1);
                }
                else if (n + 1 < parts.length) sayPart(n + 1);
                else setSpeaking(false, null, '');
              };
              utterance.onstart = () => {
                startedAt = performance.now();
              };
              utterance.onend = () => {
                // Speech takes about 70 ms a letter. Far less means the voice skipped the words ("question mark").
                const skipped = startedAt === null || (part.length > 20 && performance.now() - startedAt < part.length * 20);
                if (skipped && isCurrent()) brokenVoices.add(voice.voiceURI);
                finish(skipped);
              };
              utterance.onerror = () => finish(true);
              window.speechSynthesis.speak(utterance);
              // Some browsers never report the end. An online voice that goes silent is replaced; a device voice has finished.
              fallbackTimerRef.current = setTimeout(() => finish(!voice.localService), Math.max(6000, part.length * 180));
            };
            sayPart(0);
          };
          if (serverFirst) playServerVoice(() => tryVoice(0));
          else tryVoice(0);
        })
        .catch(() => setSpeaking(false, null, ''));
    },
    [clearFallbackTimer, isSpeaking, setSpeaking, speakingId, stop, voiceLanguages]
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
