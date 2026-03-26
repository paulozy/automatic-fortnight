import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useLeagueTable(leagueId: string) {
  return useQuery({
    queryKey: ['league-table', leagueId],
    queryFn: () => api.get(`/leagues/${leagueId}/table`).then((r) => r.data),
    staleTime: 60_000,
    enabled: !!leagueId,
  });
}
