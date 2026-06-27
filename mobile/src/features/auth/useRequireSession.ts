import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useSessionStore } from '@/store/session';

export function useRequireSession() {
  const router = useRouter();
  const accessToken = useSessionStore((state) => state.accessToken);

  useEffect(() => {
    if (!accessToken) {
      router.replace('/auth/login');
    }
  }, [accessToken, router]);

  return accessToken;
}
