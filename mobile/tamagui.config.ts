import { createTamagui } from 'tamagui';

export const config = createTamagui({
  tokens: {
    color: {
      background: '#F7F8FA',
      surface: '#FFFFFF',
      text: '#17202A',
      mutedText: '#65748B',
      border: '#D8DEE8',
      accent: '#1C7C54',
      accentSoft: '#E8F4EE',
      danger: '#B42318',
      warning: '#B7791F',
    },
    radius: {
      1: 6,
      2: 8,
      3: 12,
    },
    space: {
      1: 4,
      2: 8,
      3: 12,
      4: 16,
      5: 20,
      6: 24,
      true: 16,
    },
    size: {
      1: 32,
      2: 40,
      3: 48,
      true: 40,
    },
    zIndex: {
      1: 1,
    },
  },
  themes: {
    light: {
      background: '#F7F8FA',
      color: '#17202A',
    },
  },
});

export default config;

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppConfig {}
}

type AppConfig = typeof config;
