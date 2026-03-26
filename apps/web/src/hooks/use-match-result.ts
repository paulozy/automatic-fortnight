import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useMatchResult(matchId: string) {
  return useQuery({
    queryKey: ['match', matchId],
    queryFn: () => api.get(`/leagues/splits/${matchId}/matches`).then((r) => r.data),
    staleTime: Infinity,
    enabled: !!matchId,
  });
}
