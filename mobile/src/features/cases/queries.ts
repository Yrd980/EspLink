import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useCases() {
  return useQuery({
    queryKey: ['cases'],
    queryFn: () => api.cases(),
  });
}

export function useCaseDetail(slug: string) {
  return useQuery({
    queryKey: ['cases', slug],
    enabled: Boolean(slug),
    queryFn: () => api.caseDetail(slug),
  });
}

export function useCaseCompatibility(params: {
  accessToken: string | null;
  slug: string;
  deviceId: string | null;
}) {
  return useQuery({
    queryKey: ['cases', params.slug, 'compatibility', params.deviceId],
    enabled: Boolean(params.accessToken && params.slug && params.deviceId),
    queryFn: () => api.caseCompatibility(params.accessToken!, params.slug, params.deviceId!),
  });
}
