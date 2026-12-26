import React, { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { changeLanguage } from '../api/endpoints.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useLangStore, useUiLang } from '../store/useLangStore.js';
import { SUPPORTED_LANGUAGES } from '../utils/clinicalLogic.js';
import { LanguagesSwapIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

/** Shows the current language; opens the picker. Opens by itself the first time the app is used. */
export function LanguageButton() {
  const dialogRef = useRef(null);
  const queryClient = useQueryClient();
  const chosen = useLangStore((s) => s.lang);
  const setLang = useLangStore((s) => s.setLang);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const { langCode, t } = useUiLang();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!chosen && !user && !dialogRef.current.open) dialogRef.current.showModal();
  }, [chosen, user]);

  const pick = async (code) => {
    setError(false);
    if (user) {
      setSaving(true);
      try {
        setUser(await changeLanguage(code)); // the account and any visit without a plan follow
        queryClient.invalidateQueries();
      } catch {
        setError(true);
        return;
      } finally {
        setSaving(false);
      }
    }
    setLang(code);
    dialogRef.current.close();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current.showModal()}
        aria-label={t.changeLanguage}
        className="group inline-flex min-h-12 sm:min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap cursor-pointer"
      >
        <LanguagesSwapIcon className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
        <span className="indic-text">{SUPPORTED_LANGUAGES.find((l) => l.code === langCode)?.nativeName}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="language-title"
        className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-50 dark:backdrop:bg-black/70"
      >
        <h2 id="language-title" className="text-xl font-bold text-slate-900 dark:text-slate-50 indic-text">
          {t.chooseLanguage}
          {langCode !== 'en' ? <span className="block text-sm font-medium text-slate-500 dark:text-slate-400">Choose your language</span> : null}
        </h2>
        {error ? (
          <p role="alert" className="mt-3 text-base font-medium text-red-800 dark:text-red-300 indic-text">{t.retryCheck}</p>
        ) : null}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              disabled={saving}
              aria-pressed={l.code === langCode}
              onClick={() => pick(l.code)}
              className={cn(
                'min-h-14 rounded-xl border px-3 py-2 text-left transition-colors duration-150 cursor-pointer disabled:opacity-60',
                l.code === chosen
                  ? 'border-teal-600 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/60'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
              )}
            >
              <span className="block text-lg font-semibold text-slate-900 dark:text-slate-50 indic-text">{l.nativeName}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{l.englishName}</span>
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
