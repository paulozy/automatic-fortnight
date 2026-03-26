import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useTournament(tournamentId: string) {
  return useQuery({
    queryKey: ['tournament', tournamentId],
    queryFn: () => api.get(`/tournaments/${tournamentId}`).then((r) => r.data),
    staleTime: 30_000,
    enabled: !!tournamentId,
  });
}

export function useTournamentBracket(tournamentId: string) {
  return useQuery({
    queryKey: ['tournament-bracket', tournamentId],
    queryFn: () => api.get(`/tournaments/${tournamentId}/bracket`).then((r) => r.data),
    staleTime: 30_000,
    enabled: !!tournamentId,
  });
}
