import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useDeployments(accessToken: string | null) {
  return useQuery({
    queryKey: ['deployments'],
    enabled: Boolean(accessToken),
    queryFn: () => api.deployments(accessToken!),
  });
}
