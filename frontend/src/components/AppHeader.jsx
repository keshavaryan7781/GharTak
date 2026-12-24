import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore.js';
import { useVisitUIStore } from '../store/useVisitUIStore.js';
import { useUiLang } from '../store/useLangStore.js';
import { LanguageButton } from './LanguageButton.jsx';

/**
 * Clean 3-zone top bar: [Wordmark] — [Nav links] — [1 primary action]
 */
export function AppHeader({ navLinks = [], rightSlot = null }) {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetVisitUI = useVisitUIStore((s) => s.resetVisitUI);

  const { t: patientLabels } = useUiLang();
  const isDoctor = role === 'doctor'; // doctor screens are in English
  const signOutLabel = isDoctor ? 'Sign Out' : patientLabels.signOut;

  const homePath = role === 'doctor' ? '/doctor/queue' : role === 'patient' ? '/patient/join' : '/';

  const handleLogout = () => {
    logout();
    resetVisitUI();
    navigate('/');
  };

  return (
    <header className="no-print border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          to={homePath}
          className="text-lg font-bold tracking-tight text-teal-800 whitespace-nowrap shrink-0"
        >
          GharTak
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        {navLinks.length > 0 ? (
          <nav aria-label="Primary" className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : (
          <div className="hidden sm:block" />
        )}

        {/* Zone 3: Single primary action or account sign-out */}
        <div className="flex items-center gap-3 shrink-0">
          {isDoctor ? null : <LanguageButton />}
          {rightSlot ? (
            rightSlot
          ) : user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="indic-text">{signOutLabel}</span>
            </button>
          ) : (
            <Link
              to="/register"
              className="inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              {patientLabels.createAccount}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
