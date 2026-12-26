import React, { useEffect, useRef } from 'react';

const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const humanCheckOn = Boolean(SITE_KEY);

let loading;
function loadScript() {
  loading ??= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = SCRIPT;
    el.onload = resolve;
    el.onerror = () => {
      loading = undefined; // allow another try
      reject(new Error('human check did not load'));
    };
    document.head.appendChild(el);
  });
  return loading;
}

/** Cloudflare Turnstile box. Shows nothing until VITE_TURNSTILE_SITE_KEY is set. A token works once: change `key` to get a new one. */
export function HumanCheck({ onToken }) {
  const boxRef = useRef(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let widget;
    let gone = false;
    onTokenRef.current('');
    loadScript()
      .then(() => {
        if (gone) return;
        widget = window.turnstile.render(boxRef.current, {
          sitekey: SITE_KEY,
          size: 'flexible',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
        });
      })
      .catch(() => {
        if (!gone && boxRef.current) boxRef.current.textContent = 'The human check could not load. Please check your internet and reload the page.';
      });
    return () => {
      gone = true;
      if (widget) window.turnstile.remove(widget);
    };
  }, []);

  return SITE_KEY ? <div ref={boxRef} className="min-h-16 text-sm font-medium text-red-800 dark:text-red-300" /> : null;
}
