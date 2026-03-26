import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

interface MarketFilters {
  position?: string;
  minOverall?: number;
  maxOverall?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export function useMarketPlayers(filters: MarketFilters = {}) {
  return useQuery({
    queryKey: ['market-players', filters],
    queryFn: () => api.get('/market/players', { params: filters }).then((r) => r.data),
    staleTime: 30_000,
  });
}
