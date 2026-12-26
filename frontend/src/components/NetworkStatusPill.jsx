import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

export function NetworkStatusPill() {
  const [status, setStatus] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'
  );

  useEffect(() => {
    let timer = null;
    const handleOffline = () => {
      if (timer) clearTimeout(timer);
      setStatus('offline');
    };
    const handleOnline = () => {
      setStatus('reconnected');
      timer = setTimeout(() => setStatus('online'), 2500);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (status === 'online') return null;

  if (status === 'offline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-white/80 px-3 py-0.5 text-xs font-semibold text-amber-900 whitespace-nowrap dark:border-amber-700 dark:bg-amber-950/90 dark:text-amber-200"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>You are offline — changes will retry once connected</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap motion-safe:animate-badge-in dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300"
    >
      <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Reconnected</span>
    </div>
  );
}
