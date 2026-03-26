import { useState } from 'react';
import { useMyTeam } from '../hooks/use-my-team';
import { useMarketPlayers } from '../hooks/use-market-players';
import { Panel } from '../components/ui/Panel';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { CoinsDisplay } from '../components/ui/CoinsDisplay';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import { queryClient } from '../lib/query-client';
import api from '../lib/api';

const POSITIONS = ['all', 'top', 'jungle', 'mid', 'adc', 'support'] as const;

export function Market() {
  const { data: team } = useMyTeam();
  const [position, setPosition] = useState<string>('all');
  const [page, setPage] = useState(1);
  const filters = {
    position: position === 'all' ? undefined : position,
    page,
    limit: 12,
  };
  const { data, isLoading } = useMarketPlayers(filters);

  async function handleBuy(playerId: string) {
    await api.post('/market/buy', { playerId });
    queryClient.invalidateQueries({ queryKey: ['my-team'] });
    queryClient.invalidateQueries({ queryKey: ['market-players'] });
  }

  function ovrColor(ovr: number) {
    if (ovr >= 85) return 'text-gold';
    if (ovr >= 75) return 'text-blue';
    return 'text-white/80';
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="font-display font-black text-2xl">Mercado</h1>
        {team && (
          <div className="flex items-center gap-3">
            <CoinsDisplay amount={team.coins ?? 0} />
            <span className="text-white/70 text-sm font-body">
              {team.players?.length ?? 0}/10 jogadores
            </span>
          </div>
        )}
      </div>

      {/* Filtros de posicao */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            onClick={() => { setPosition(pos); setPage(1); }}
            className={cn(
              'px-4 py-1.5 rounded-pill font-body font-semibold text-sm border transition-colors whitespace-nowrap',
              position === pos
                ? 'bg-blue/20 text-blue border-blue/30'
                : 'border-line2 text-white/70 hover:text-white',
            )}
          >
            {pos === 'all' ? 'Todos' : pos.toUpperCase()}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSpinner size="lg" className="py-12" />
      ) : (
        <>
          <div className="space-y-2">
            {data?.players?.map((p: any) => {
              const canAfford = (team?.coins ?? 0) >= (p.marketValue ?? 0);
              const isFreeAgent = p.teamId === null;

              return (
                <div
                  key={p.id}
                  className="flex items-center gap-4 bg-bg1 border border-line2 rounded-btn px-4 py-3"
                >
                  <span className={cn('font-display font-black text-xl w-10', ovrColor(p.overall))}>
                    {p.overall}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-body font-semibold truncate">{p.nickname}</p>
                    <p className="text-xs text-white/70 font-body uppercase">{p.position}</p>
                  </div>
                  <div className="hidden sm:flex gap-3 text-xs font-mono text-white/80">
                    <span>EG {p.earlyGame}</span>
                    <span>MG {p.midGame}</span>
                    <span>LG {p.lateGame}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-gold text-sm">
                      {isFreeAgent ? 'Gratis' : p.marketValue?.toLocaleString()}
                    </p>
                  </div>
                  <PrimaryButton
                    size="sm"
                    disabled={!isFreeAgent && !canAfford}
                    onClick={() => handleBuy(p.id)}
                    className={!isFreeAgent && !canAfford ? 'cursor-not-allowed' : ''}
                  >
                    {isFreeAgent ? 'Contratar' : 'Oferecer'}
                  </PrimaryButton>
                </div>
              );
            })}
            {data?.players?.length === 0 && (
              <p className="text-white/70 text-sm text-center py-8">Nenhum jogador encontrado</p>
            )}
          </div>

          {/* Paginacao */}
          {data?.totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-6">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-btn border border-line2 text-sm font-body disabled:opacity-30"
              >
                Anterior
              </button>
              <span className="px-3 py-1.5 text-sm font-mono text-white/80">
                {page}/{data.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                disabled={page === data.totalPages}
                className="px-3 py-1.5 rounded-btn border border-line2 text-sm font-body disabled:opacity-30"
              >
                Proximo
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
