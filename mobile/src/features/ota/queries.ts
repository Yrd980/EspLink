import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useOtaReleases() {
  return useQuery({
    queryKey: ['ota-releases'],
    queryFn: () => api.otaReleases(),
  });
}
