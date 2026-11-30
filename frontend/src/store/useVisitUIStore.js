import { create } from 'zustand';

/**
 * Ephemeral client UI state for the active visit flow and speech playback.
 * Never holds visit objects or doctor queue arrays.
 */
export const useVisitUIStore = create((set) => ({
  activeVisitId: null,
  currentStep: 'join',
  isSpeaking: false,
  speakingId: null,
  fallbackCaption: '',
  setActiveVisitId: (activeVisitId) => set({ activeVisitId }),
  setCurrentStep: (currentStep) => set({ currentStep }),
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
