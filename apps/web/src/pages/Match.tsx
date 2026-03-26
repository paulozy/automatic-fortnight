import { useParams } from 'react-router-dom';
import { useMatchResult } from '../hooks/use-match-result';
import { useMyTeam } from '../hooks/use-my-team';
import { Panel } from '../components/ui/Panel';
import { TeamShield } from '../components/TeamShield';
import { WinProbBar } from '../components/WinProbBar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import type { HighlightPhase } from '@oesm/shared-types';

const PHASE_COLORS: Record<HighlightPhase, string> = {
  early: 'border-teal/30 bg-teal/5 text-teal',
  mid: 'border-blue/30 bg-blue/5 text-blue',
  late: 'border-orange/30 bg-orange/5 text-orange',
  negative: 'border-red/30 bg-red/5 text-red',
};

export function Match() {
  const { id } = useParams<{ id: string }>();
  const { data: match, isLoading } = useMatchResult(id ?? '');
  const { data: team } = useMyTeam();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!match) {
    return <p className="text-white/70 text-center py-12">Partida nao encontrada</p>;
  }

  const isMyTeamHome = match.homeTeamId === team?.id;
  const isMyTeamAway = match.awayTeamId === team?.id;
  const myTeamWon =
    (isMyTeamHome && match.homeScore > match.awayScore) ||
    (isMyTeamAway && match.awayScore > match.homeScore);
  const involves = isMyTeamHome || isMyTeamAway;

  return (
    <div>
      {/* Header placar */}
      <div className="text-center mb-8">
        {involves && (
          <span
            className={cn(
              'inline-block text-xs font-display font-bold uppercase px-3 py-1 rounded-pill mb-4',
              myTeamWon ? 'bg-teal/20 text-teal' : 'bg-red/20 text-red',
            )}
          >
            {myTeamWon ? 'VITORIA' : 'DERROTA'}
          </span>
        )}

        <div className="flex items-center justify-center gap-8">
          <div className={cn('text-center', match.homeScore < match.awayScore && 'opacity-50')}>
            <TeamShield
              letter={match.homeTeamName?.[0] ?? 'H'}
              gradient="bg-gradient-to-br from-blue to-purple"
              size="lg"
            />
            <p className="font-body font-semibold text-sm mt-2">{match.homeTeamName}</p>
          </div>

          <div className="font-display font-black text-5xl">
            {match.homeScore} <span className="text-white/40">:</span> {match.awayScore}
          </div>

          <div className={cn('text-center', match.awayScore < match.homeScore && 'opacity-50')}>
            <TeamShield
              letter={match.awayTeamName?.[0] ?? 'A'}
              gradient="bg-gradient-to-br from-red to-orange"
              size="lg"
            />
            <p className="font-body font-semibold text-sm mt-2">{match.awayTeamName}</p>
          </div>
        </div>
      </div>

      {/* Grid 2 colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Highlights */}
        <Panel title="Destaques">
          {match.highlights?.length > 0 ? (
            <div className="space-y-3">
              {match.highlights.map((h: any, i: number) => (
                <div
                  key={i}
                  className={cn(
                    'border rounded-btn p-3',
                    PHASE_COLORS[h.phase as HighlightPhase] ?? 'border-line2',
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-display font-bold uppercase">{h.phase}</span>
                  </div>
                  <p className="font-body text-sm">{h.text}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/70 text-sm">Nenhum destaque</p>
          )}
        </Panel>

        {/* Estatisticas */}
        <Panel title="Estatisticas">
          <div className="space-y-4">
            {match.preMatchWinProb !== undefined && (
              <div>
                <p className="text-xs text-white/70 font-body mb-2">Probabilidade pre-jogo</p>
                <WinProbBar you={match.preMatchWinProb} opp={100 - match.preMatchWinProb} />
              </div>
            )}

            {match.homeStrength !== undefined && (
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-body text-white/80">Forca {match.homeTeamName}</span>
                  <span className="font-mono">{match.homeStrength}</span>
                </div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-body text-white/80">Forca {match.awayTeamName}</span>
                  <span className="font-mono">{match.awayStrength}</span>
                </div>
              </div>
            )}

            {match.xpGained !== undefined && (
              <div className="pt-3 border-t border-line">
                <div className="flex justify-between text-sm">
                  <span className="font-body text-white/80">XP ganho</span>
                  <span className="font-mono text-gold">+{match.xpGained}</span>
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
