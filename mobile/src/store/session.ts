import { create } from 'zustand';
import type { AuthMeResponse } from '@/services/contracts';
import { deleteToken, getToken, setToken } from '@/services/token-storage';

const ACCESS_TOKEN_KEY = 'esplink.authing.access_token';

type SessionState = {
  accessToken: string | null;
  me: AuthMeResponse | null;
  hydrated: boolean;
  setAccessToken: (token: string | null) => Promise<void>;
  setMe: (me: AuthMeResponse | null) => void;
  hydrate: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const useSessionStore = create<SessionState>((set) => ({
  accessToken: null,
  me: null,
  hydrated: false,
  setAccessToken: async (token) => {
    if (token) {
      await setToken(ACCESS_TOKEN_KEY, token);
    } else {
      await deleteToken(ACCESS_TOKEN_KEY);
    }
    set({ accessToken: token });
  },
  setMe: (me) => set({ me }),
  hydrate: async () => {
    const accessToken = await getToken(ACCESS_TOKEN_KEY);
    set({ accessToken, hydrated: true });
  },
  signOut: async () => {
    await deleteToken(ACCESS_TOKEN_KEY);
    set({ accessToken: null, me: null });
  },
}));
