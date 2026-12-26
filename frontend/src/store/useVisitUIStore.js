import { create } from 'zustand';

/**
 * Ephemeral client UI state for the active visit flow and speech playback.
 * Never holds visit objects or doctor queue arrays.
 */
export const useVisitUIStore = create((set, get) => ({
  activeVisitId: null,
  currentStep: 'join',
  isSpeaking: false,
  speakingId: null,
  fallbackCaption: '',
  speechRate: 1.0,
  setActiveVisitId: (activeVisitId) => set({ activeVisitId }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  setSpeechRate: (speechRate) => set({ speechRate: speechRate === 0.85 ? 0.85 : 1.0 }),
  toggleSpeechRate: () => set({ speechRate: get().speechRate === 0.85 ? 1.0 : 0.85 }),
  setSpeaking: (isSpeaking, speakingId = null, fallbackCaption = '') =>
    set({ isSpeaking, speakingId, fallbackCaption }),
  resetVisitUI: () =>
    set({
      activeVisitId: null,
      currentStep: 'join',
      isSpeaking: false,
      speakingId: null,
      fallbackCaption: '',
    }),
}));
