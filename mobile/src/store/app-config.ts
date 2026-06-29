import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { mobileConfig, normalizeBaseUrl } from '@/services/config';

const API_BASE_URL_KEY = 'esplink.mobile.api_base_url';
const API_BASE_URL_DEFAULT_KEY = 'esplink.mobile.api_base_url.default';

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
    const [storedApiBaseUrl, storedDefaultApiBaseUrl] = await Promise.all([
      AsyncStorage.getItem(API_BASE_URL_KEY),
      AsyncStorage.getItem(API_BASE_URL_DEFAULT_KEY),
    ]);
    const apiBaseUrl =
      storedApiBaseUrl && storedDefaultApiBaseUrl === mobileConfig.apiBaseUrl
        ? normalizeBaseUrl(storedApiBaseUrl)
        : mobileConfig.apiBaseUrl;

    if (storedApiBaseUrl && storedDefaultApiBaseUrl !== mobileConfig.apiBaseUrl) {
      await AsyncStorage.multiRemove([API_BASE_URL_KEY, API_BASE_URL_DEFAULT_KEY]);
    }

    set({
      apiBaseUrl,
      hydrated: true,
    });
  },
  setApiBaseUrl: async (value) => {
    const apiBaseUrl = normalizeBaseUrl(value);
    await AsyncStorage.multiSet([
      [API_BASE_URL_KEY, apiBaseUrl],
      [API_BASE_URL_DEFAULT_KEY, mobileConfig.apiBaseUrl],
    ]);
    set({ apiBaseUrl });
  },
  resetApiBaseUrl: async () => {
    await AsyncStorage.multiRemove([API_BASE_URL_KEY, API_BASE_URL_DEFAULT_KEY]);
    set({ apiBaseUrl: mobileConfig.apiBaseUrl });
  },
}));
