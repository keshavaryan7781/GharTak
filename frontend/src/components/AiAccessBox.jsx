import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KeyRound, LoaderCircle, PlayCircle, Ticket, X } from 'lucide-react';
import { checkAiAccess, getHealth } from '../api/endpoints.js';
import { useAiAccessStore } from '../store/useAiAccessStore.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useLangStore } from '../store/useLangStore.js';
import { HumMascot } from './HumMascot.jsx';
import { Button, Input, Label } from './ui/primitives.jsx';
import { cn } from '../lib/utils.js';

const CHOICES = [
  { mode: 'sample', Icon: PlayCircle, title: 'Just looking around', body: 'Sample visit with a made-up patient and ready-made answers. No key, no cost, no homework.' },
  { mode: 'key', Icon: KeyRound, title: 'I brought my own key', body: 'Real AI with your own Gemini key. My favourite kind of guest.' },
  { mode: 'code', Icon: Ticket, title: 'I know the secret code', body: 'Real AI for our developers. (No, “please” is not the code.)' },
];

// What Hum says in the speech bubble
const SAYS = {
  start: 'Hi, I’m Hum! AI brains aren’t free. How shall we do this?',
  key: 'Go on, paste it. I’m not looking!',
  code: 'Whisper it to me. I’m not looking!',
  thinking: 'Hmm, let me check that...',
  sad: 'Oh no. That one didn’t work.',
};

const BAR = {
  sample: 'Sample visit: ready-made answers, not live AI. Use “Fill sample login”, then doctor code DR-DEMO1.',
  key: 'Real AI, using your own Gemini key.',
  code: 'Real AI, using your access code.',
};

/** Public site only (ACCESS_CODE set on the server): asks once per tab how to use the AI, then shows the choice in a thin bar. */
export function AiAccessBox() {
  const dialogRef = useRef(null);
  const { data: health } = useQuery({ queryKey: ['health'], queryFn: getHealth, staleTime: 60_000, retry: 1 });
  const { mode, asking, reason, choose, ask, close } = useAiAccessStore();
  const language = useLangStore((s) => s.lang);
  const user = useAuthStore((s) => s.user);
  const languageDone = Boolean(language || user); // the language box comes first
  const [picked, setPicked] = useState(null);
  const [secret, setSecret] = useState('');
  const needed = Boolean(health?.accessCodeNeeded);

  const check = useMutation({
    mutationFn: ({ mode: m, secret: s }) => checkAiAccess(m, s),
    onSuccess: (_, { mode: m, secret: s }) => {
      setSecret('');
      choose(m, s);
    },
  });

  useEffect(() => {
    if (needed && !mode && languageDone) ask();
  }, [needed, mode, languageDone, ask]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (asking && !dialog.open) dialog.showModal();
    if (!asking && dialog.open) dialog.close();
  }, [asking, needed]);

  if (!needed) return null;

  const pick = (next) => {
    check.reset();
    setSecret('');
    if (next === 'sample') choose('sample');
    else setPicked(next);
  };

  const submit = (e) => {
    e.preventDefault();
    check.mutate({ mode: picked, secret: secret.trim() });
  };

  const error = check.error?.message || reason;
  const mood = check.isPending ? 'thinking' : error ? 'sad' : picked ? 'shy' : 'happy';
  const says = check.isPending ? SAYS.thinking : check.error ? SAYS.sad : SAYS[picked || 'start'];

  return (
    <>
      {mode ? (
        <div className="no-print flex flex-wrap items-center justify-center gap-x-3 bg-teal-800 px-4 text-center text-sm font-medium text-white">
          <span className="py-1.5">{BAR[mode]}</span>
          <button type="button" onClick={() => ask()} className="min-h-10 px-2 font-bold underline underline-offset-4 cursor-pointer">
            Change
          </button>
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        lang="en"
        onClose={() => {
          setPicked(null);
          setSecret('');
          check.reset();
          close();
        }}
        aria-labelledby="ai-access-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/50 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-50 dark:backdrop:bg-black/70"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="ai-access-title" className="pr-12 text-xl font-bold">Welcome to HUMDUM</h2>
        <div className="mt-3 flex items-center gap-3">
          <HumMascot mood={mood} className="h-24 w-24 shrink-0" />
          <p aria-live="polite" className="rounded-2xl rounded-bl-sm bg-teal-50 px-4 py-3 text-base font-semibold leading-snug text-teal-950 dark:bg-teal-950/70 dark:text-teal-100">
            {says}
          </p>
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </p>
        ) : null}

        <div className="mt-4 space-y-2.5">
          {CHOICES.map(({ mode: m, Icon, title, body }) => (
            <div
              key={m}
              className={cn(
                'rounded-2xl border transition-colors duration-150',
                picked === m
                  ? 'border-teal-500 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/60'
                  : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-teal-700 dark:hover:bg-slate-800'
              )}
            >
              <button
                type="button"
                onClick={() => pick(m)}
                aria-expanded={m === 'sample' ? undefined : picked === m}
                className="flex w-full items-center gap-3.5 rounded-2xl p-3.5 text-left cursor-pointer"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-900/70 dark:text-teal-200">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-base font-bold">{title}</span>
                  <span className="block text-sm leading-snug text-slate-600 dark:text-slate-400">{body}</span>
                </span>
              </button>

              {picked === m ? (
                <form onSubmit={submit} className="space-y-3 px-3.5 pb-3.5">
                  <div>
                    <Label htmlFor="ai-access-secret">{m === 'key' ? 'Gemini API key' : 'Access code'}</Label>
                    <Input
                      id="ai-access-secret"
                      type="password"
                      autoComplete="off"
                      autoFocus
                      value={secret}
                      onChange={(e) => {
                        setSecret(e.target.value);
                        if (check.isError) check.reset(); // trying again: Hum cheers up
                      }}
                    />
                  </div>
                  {m === 'key' ? (
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      Your key stays in this tab until you close it. Our server uses it only for your requests and never saves it.
                      Please use made-up patient details.{' '}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-teal-800 underline underline-offset-4 dark:text-teal-300"
                      >
                        Get a free key
                      </a>
                    </p>
                  ) : null}
                  <Button type="submit" className="w-full" disabled={!secret.trim() || check.isPending}>
                    {check.isPending ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : null}
                    <span>{check.isPending ? 'Checking...' : 'Let me in!'}</span>
                  </Button>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      </dialog>
    </>
  );
}
