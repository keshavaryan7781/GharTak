import React from 'react';
import { useThemeStore } from '../store/useThemeStore.js';
import { ThemeMorphIcon } from './icons/index.js';
import { cn } from '../lib/utils.js';

export function ThemeToggle({ className, patientSize = false }) {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle light or dark theme"
      aria-pressed={isDark}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={cn(
        'group relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800 dark:hover:text-amber-200 transition-all duration-200 ease-out active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400',
        patientSize ? 'min-h-12 min-w-12' : 'min-h-10 min-w-10',
        className
      )}
    >
      <ThemeMorphIcon isDark={isDark} className="h-5 w-5" />
    </button>
  );
}
