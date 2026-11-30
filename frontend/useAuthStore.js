import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Persisted authentication state (token, role, user profile).
 * Server state (visits, queue) is never stored here.
 */
export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      role: null,
      user: null,
      setAuth: ({ token, role, user }) => set({ token, role, user }),
      setUser: (user) => set((state) => ({ ...state, user })),
      logout: () => set({ token: null, role: null, user: null }),
    }),
    {
      name: 'ghartak-auth-storage',
    }
  )
);
