import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useSeason() {
  return useQuery({
    queryKey: ['season-current'],
    queryFn: () => api.get('/season/current').then((r) => r.data),
    staleTime: 60_000,
  });
}
