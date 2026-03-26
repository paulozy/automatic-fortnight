import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useMyTeam() {
  return useQuery({
    queryKey: ['my-team'],
    queryFn: () => api.get('/teams/mine').then((r) => r.data),
    staleTime: 30_000,
  });
}
