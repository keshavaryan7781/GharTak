import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export function applyThemeClass(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function applyComfortTextClass(enabled) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('text-comfort-lg', Boolean(enabled));
}

export const useThemeStore = create(
  persist(
    (set, get) => ({
      theme: 'light',
      comfortText: false,
      setTheme: (theme) => {
        const next = theme === 'dark' ? 'dark' : 'light';
        applyThemeClass(next);
        set({ theme: next });
      },
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        applyThemeClass(next);
        set({ theme: next });
      },
      toggleComfortText: () => {
        const next = !get().comfortText;
        applyComfortTextClass(next);
        set({ comfortText: next });
      },
    }),
    {
      name: 'humdum-theme',
      onRehydrateStorage: () => (state) => {
        applyThemeClass(state?.theme || 'light');
        applyComfortTextClass(Boolean(state?.comfortText));
      },
    }
  )
);
