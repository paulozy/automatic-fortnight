import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useTransferHistory() {
  return useQuery({
    queryKey: ['transfer-history'],
    queryFn: () => api.get('/market/history').then((r) => r.data),
    staleTime: 30_000,
  });
}
