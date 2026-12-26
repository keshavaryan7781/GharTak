import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../api/endpoints.js';
import { useUiLang } from '../store/useLangStore.js';

let loading;
let readyFor; // Google wants initialize() once per page load
let onToken; // whichever button is on screen now
function loadScript() {
  loading ??= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://accounts.google.com/gsi/client';
    el.onload = resolve;
    el.onerror = () => {
      loading = undefined; // allow another try
      reject(new Error('Google sign-in did not load'));
    };
    document.head.appendChild(el);
  });
  return loading;
}

/** The client ID comes from the server, so it is set in one place only. '' = Google sign-in is off. */
export function useGoogleClientId() {
  const { data } = useQuery({ queryKey: ['health'], queryFn: getHealth, staleTime: 60_000, retry: 1 });
  return data?.googleClientId || '';
}

/** Google's own button. Gives back the signed credential; the server checks it. Shows nothing when Google sign-in is off. */
export function GoogleButton({ onCredential }) {
  const clientId = useGoogleClientId();
  const { langCode } = useUiLang();
  const boxRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;
    let gone = false;
    // Google draws late, so each drawing gets its own box: removing the box removes a late drawing too.
    const slot = document.createElement('div');
    boxRef.current.replaceChildren(slot);
    onToken = (credential) => callbackRef.current(credential);
    loadScript()
      .then(() => {
        if (gone) return;
        const { id } = window.google.accounts;
        if (readyFor !== clientId) {
          id.initialize({ client_id: clientId, callback: (r) => onToken(r.credential) });
          readyFor = clientId;
        }
        id.renderButton(slot, {
          size: 'large',
          text: 'continue_with',
          locale: langCode,
          width: Math.min(400, boxRef.current.offsetWidth),
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      slot.remove();
    };
  }, [clientId, langCode]);

  if (!clientId) return null;
  return (
    <>
      <div ref={boxRef} className="flex min-h-11 justify-center" />
      {failed ? <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">Google sign-in could not load. Please check your internet.</p> : null}
    </>
  );
}

export function OrLine() {
  const { t } = useUiLang();
  return (
    <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      <span>{t.or}</span>
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
    </div>
  );
}
