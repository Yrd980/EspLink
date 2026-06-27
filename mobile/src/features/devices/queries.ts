import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useDevices(accessToken: string | null) {
  return useQuery({
    queryKey: ['devices'],
    enabled: Boolean(accessToken),
    queryFn: () => api.devices(accessToken!),
  });
}

export function useDevice(accessToken: string | null, id: string) {
  return useQuery({
    queryKey: ['devices', id],
    enabled: Boolean(accessToken && id),
    queryFn: () => api.device(accessToken!, id),
  });
}
