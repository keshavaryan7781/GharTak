import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore.js';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { useUiLang } from '../store/useLangStore.js';
import { useThemeStore } from '../store/useThemeStore.js';
import { haptic } from '../utils/haptics.js';
import { HumdumLogo } from './HumdumLogo.jsx';
import { LogoutDoorIcon } from './icons/index.js';
import { LanguageButton } from './LanguageButton.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

export function AppHeader({ navLinks = [], rightSlot = null }) {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetVisitUI = useVisitUIStore((s) => s.resetVisitUI);
  const comfortText = useThemeStore((s) => s.comfortText);
  const toggleComfortText = useThemeStore((s) => s.toggleComfortText);

  const { t: patientLabels } = useUiLang();
  const isDoctor = role === 'doctor';
  const signOutLabel = isDoctor ? 'Sign Out' : patientLabels.signOut;

  const homePath = role === 'doctor' ? '/doctor/queue' : role === 'patient' ? '/patient/join' : '/';

  const handleLogout = () => {
    logout();
    resetVisitUI();
    navigate('/');
  };

  return (
    <header className="no-print border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 transition-colors duration-150">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">

        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <Link
            to={homePath}
            className="group inline-flex items-center whitespace-nowrap shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
          >
            <HumdumLogo size="sm" compact />
          </Link>
          {role ? (
            <span className="hidden md:inline-flex items-center rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 capitalize whitespace-nowrap">
              {role}
            </span>
          ) : null}
        </div>

        {navLinks.length > 0 ? (
          <nav
            aria-label="Primary"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="hover:text-teal-800 dark:hover:text-teal-300 hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : (
          <div className="hidden sm:block" />
        )}

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {isDoctor ? null : <LanguageButton />}
          {isDoctor ? null : (
            <button
              type="button"
              onClick={() => {
                haptic(15);
                toggleComfortText();
              }}
              aria-label={comfortText ? 'Use standard text size' : 'Use larger text size'}
              aria-pressed={comfortText}
              title={comfortText ? 'Standard text size (A)' : 'Larger text size (A+)'}
              className="inline-flex min-h-12 min-w-12 sm:min-h-10 sm:min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white transition-all duration-150 ease-out active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
            >
              {comfortText ? 'A+' : 'A'}
            </button>
          )}
          <ThemeToggle patientSize={!isDoctor} />
          {rightSlot ? (
            rightSlot
          ) : user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="group inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogoutDoorIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline indic-text">{signOutLabel}</span>
            </button>
          ) : (
            <Link
              to="/register"
              className="hidden sm:inline-flex min-h-10 items-center rounded-xl bg-teal-700 px-3.5 sm:px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 whitespace-nowrap shrink-0"
            >
              {patientLabels.createAccount}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
