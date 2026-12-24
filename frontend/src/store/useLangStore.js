import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getPatientStrings } from '../utils/clinicalLogic.js';
import { useAuthStore } from './useAuthStore.js';

/** The language picked on this device. null = never asked yet, so the picker opens by itself. */
export const useLangStore = create(
  persist((set) => ({ lang: null, setLang: (lang) => set({ lang }) }), { name: 'ghartak-language' })
);

/** Language and labels for every screen a patient (or a signed-out visitor) sees. */
export function useUiLang() {
  const chosen = useLangStore((s) => s.lang);
  const user = useAuthStore((s) => s.user);
  const langCode = chosen || user?.preferred_language || 'en';
  return { langCode, t: getPatientStrings(langCode) };
}
