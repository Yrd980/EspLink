import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminAuthMeResponse } from '../types/contracts';
import { extractAuthingAccessToken, isHeaderSafeToken } from '../utils/auth-token';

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
      setToken: (token) => {
        const accessToken = extractAuthingAccessToken(token);
        set({ token: accessToken && isHeaderSafeToken(accessToken) ? accessToken : null });
      },
      setAdmin: (admin) => set({ admin }),
      setSession: (token, admin) => {
        const accessToken = extractAuthingAccessToken(token);
        set({ token: accessToken && isHeaderSafeToken(accessToken) ? accessToken : null, admin });
      },
      logout: () => set({ token: null, admin: null }),
    }),
    {
      name: 'esplink-admin-auth',
      partialize: (state) => ({ token: state.token, admin: state.admin }),
    },
  ),
);
