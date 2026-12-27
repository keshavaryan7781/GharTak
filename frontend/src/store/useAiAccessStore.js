import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Public site only: how this visitor uses the AI. mode: null (not asked) | 'sample' | 'key' | 'code'.
 * Kept in sessionStorage on purpose: a Gemini key must disappear when the tab is closed.
 */
export const useAiAccessStore = create(
  persist(
    (set) => ({
      mode: null,
      secret: '', // the visitor's Gemini key or the access code
      asking: false, // the box is open
      reason: '', // why the server refused, shown in the box
      choose: (mode, secret = '') => set({ mode, secret, asking: false, reason: '' }),
      ask: (reason = '') => set({ asking: true, reason }),
      close: () => set({ asking: false, reason: '' }),
    }),
    {
      name: 'humdum-ai-access',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ mode, secret }) => ({ mode, secret }),
    }
  )
);

export function aiAccessHeaders({ mode, secret } = useAiAccessStore.getState()) {
  if (mode === 'key') return { 'X-Gemini-Key': secret };
  if (mode === 'code') return { 'X-Access-Code': secret };
  if (mode === 'sample') return { 'X-Sample-Visit': '1' };
  return {};
}
