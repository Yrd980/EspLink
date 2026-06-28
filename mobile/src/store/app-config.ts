import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { mobileConfig, normalizeBaseUrl } from '@/services/config';

const API_BASE_URL_KEY = 'esplink.mobile.api_base_url';

type AppConfigState = {
  apiBaseUrl: string;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setApiBaseUrl: (value: string) => Promise<void>;
  resetApiBaseUrl: () => Promise<void>;
};

export const useAppConfigStore = create<AppConfigState>((set) => ({
  apiBaseUrl: mobileConfig.apiBaseUrl,
  hydrated: false,
  hydrate: async () => {
    const storedApiBaseUrl = await AsyncStorage.getItem(API_BASE_URL_KEY);
    set({
      apiBaseUrl: storedApiBaseUrl ? normalizeBaseUrl(storedApiBaseUrl) : mobileConfig.apiBaseUrl,
      hydrated: true,
    });
  },
  setApiBaseUrl: async (value) => {
    const apiBaseUrl = normalizeBaseUrl(value);
    await AsyncStorage.setItem(API_BASE_URL_KEY, apiBaseUrl);
    set({ apiBaseUrl });
  },
  resetApiBaseUrl: async () => {
    await AsyncStorage.removeItem(API_BASE_URL_KEY);
    set({ apiBaseUrl: mobileConfig.apiBaseUrl });
  },
}));
