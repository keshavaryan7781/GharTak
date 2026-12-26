import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../api/endpoints.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useUiLang } from '../store/useLangStore.js';
import { KeyCodeIcon, ShieldSafetyIcon } from './icons/index.js';
import { NetworkStatusPill } from './NetworkStatusPill.jsx';

export function SafetyBanner() {
  const { data: health } = useQuery({ queryKey: ['health'], queryFn: getHealth, staleTime: 60_000, retry: 1 });
  const isDoctor = useAuthStore((s) => s.role) === 'doctor';
  const { t } = useUiLang();
  const demoMode = health?.llmMode === 'mock';

  return (
    <div
      role="note"
      aria-label="Clinical safety notice"
      className="no-print w-full border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-200 transition-colors duration-150"
    >
      <div className="group mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-medium leading-snug">
        <div className="flex items-center gap-2">
          <ShieldSafetyIcon className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" />
          <p>
            {isDoctor
              ? 'Communication aid only — not medical advice. Always confirm medicines and urgent symptoms with your doctor.'
              : t.safetyNote}
          </p>
        </div>
        <NetworkStatusPill />
      </div>
      {demoMode ? (
        <div className="group mx-auto mt-1 flex max-w-6xl items-center gap-2 text-xs sm:text-sm font-semibold leading-snug text-amber-950 dark:text-amber-100">
          <KeyCodeIcon className="h-4 w-4 shrink-0" />
          <p>
            Demo mode: no Gemini API key set. AI answers are fixed sample answers (Bengali demo case). Set GEMINI_API_KEY to use real AI.
          </p>
        </div>
      ) : null}
    </div>
  );
}
