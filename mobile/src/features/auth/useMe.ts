import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useSessionStore } from '@/store/session';

export function useMe() {
  const accessToken = useSessionStore((state) => state.accessToken);
  const setMe = useSessionStore((state) => state.setMe);

  return useQuery({
    queryKey: ['me'],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const me = await api.me(accessToken!);
      setMe(me);
      return me;
    },
  });
}
