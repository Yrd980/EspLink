import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminAuthMeResponse } from '../types/contracts';

type AdminPrincipal = AdminAuthMeResponse['admin'];

type AuthState = {
  token: string | null;
  admin: AdminPrincipal | null;
  setToken: (token: string) => void;
  setAdmin: (admin: AdminPrincipal) => void;
  setSession: (token: string, admin: AdminPrincipal) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      admin: null,
      setToken: (token) => set({ token }),
      setAdmin: (admin) => set({ admin }),
      setSession: (token, admin) => set({ token, admin }),
      logout: () => set({ token: null, admin: null }),
    }),
    {
      name: 'esplink-admin-auth',
      partialize: (state) => ({ token: state.token, admin: state.admin }),
    },
  ),
);
