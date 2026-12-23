import { useCallback, useEffect, useRef, useState } from 'react';
import { listen } from '../api/endpoints.js';

const MAX_MS = 90_000;

/**
 * Mic button logic: record, send the recording to the server, hand back the words.
 * status: 'idle' | 'recording' | 'writing'; error: '' | 'micDenied' | 'micFailed' | 'micSilent' (label keys).
 */
export function useSpeechIn(onText) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const recorderRef = useRef(null);
  const aliveRef = useRef(true);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false; // leaving the page: switch the microphone off and drop the recording
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    };
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError('');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('micDenied');
      return;
    }
    if (!aliveRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const chunks = [];
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 }); // plenty for speech, small on slow internet
    const timer = setTimeout(stop, MAX_MS);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      if (!aliveRef.current) return;
      setStatus('writing');
      try {
        const text = await listen(new Blob(chunks, { type: recorder.mimeType }));
        if (!aliveRef.current) return;
        if (text) onTextRef.current(text);
        else setError('micSilent');
      } catch {
        if (aliveRef.current) setError('micFailed');
      } finally {
        if (aliveRef.current) setStatus('idle');
      }
    };
    recorderRef.current = recorder;
    recorder.start();
    setStatus('recording');
  }, [stop]);

  return { status, error, start, stop };
}
