import { useParams } from 'react-router-dom';
import { useTournament, useTournamentBracket } from '../hooks/use-tournament';
import { useMyTeam } from '../hooks/use-my-team';
import { Panel } from '../components/ui/Panel';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';

export function Tournament() {
  const { id } = useParams<{ id: string }>();
  const { data: tournament, isLoading } = useTournament(id ?? '');
  const { data: bracket } = useTournamentBracket(id ?? '');
  const { data: team } = useMyTeam();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!tournament) {
    return <p className="text-white/70 text-center py-12">Torneio nao encontrado</p>;
  }

  const isLive = tournament.status === 'groups' || tournament.status === 'playoffs';

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="font-display font-black text-2xl">{tournament.name}</h1>
        {isLive && (
          <span className="text-xs font-display font-bold uppercase px-2 py-0.5 rounded-pill bg-gold/20 text-gold animate-blink">
            AO VIVO
          </span>
        )}
        <span className="text-white/70 font-body text-sm">{tournament.stage}</span>
      </div>

      {/* Status do time do user */}
      {tournament.myTeamStatus && (
        <Panel className="mb-6">
          <div className="flex items-center gap-3">
            <span className={cn(
              'text-xs font-display font-bold uppercase px-2 py-0.5 rounded-pill',
              tournament.myTeamStatus === 'eliminated' ? 'bg-red/20 text-red' : 'bg-teal/20 text-teal',
            )}>
              {tournament.myTeamStatus === 'eliminated' ? 'Eliminado' : 'Classificado'}
            </span>
            {tournament.nextMatchOpponent && (
              <span className="font-body text-sm text-white/80">
                Proxima: vs {tournament.nextMatchOpponent}
              </span>
            )}
          </div>
        </Panel>
      )}

      {/* Fase de grupos */}
      {tournament.groups && tournament.groups.length > 0 && (
        <Panel title="Fase de Grupos" className="mb-6">
          <div className="grid gap-4 md:grid-cols-2">
            {tournament.groups.map((group: any) => (
              <div key={group.name} className="border border-line rounded-btn p-3">
                <h4 className="font-display font-bold text-sm mb-2">{group.name}</h4>
                {group.teams?.map((t: any) => (
                  <div
                    key={t.teamId}
                    className={cn(
                      'flex items-center justify-between text-sm py-1',
                      t.teamId === team?.id && 'text-blue',
                    )}
                  >
                    <span className="font-body">
                      {t.teamName}
                      {t.region && <span className="text-xs text-white/60 ml-1">[{t.region}]</span>}
                    </span>
                    <span className="font-mono text-white/80">{t.wins}V {t.losses}D</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Bracket */}
      {bracket?.rounds && (
        <Panel title="Bracket">
          <div className="flex gap-8 overflow-x-auto pb-4">
            {bracket.rounds.map((round: any) => (
              <div key={round.name} className="min-w-[200px]">
                <h4 className="font-display font-bold text-xs text-white/70 uppercase mb-3">
                  {round.name}
                </h4>
                <div className="space-y-4">
                  {round.matches?.map((m: any) => (
                    <div
                      key={m.id}
                      className={cn(
                        'border rounded-btn p-2',
                        m.status === 'finished' ? 'border-line2' : 'border-blue/30',
                      )}
                    >
                      {[
                        { name: m.team1Name, score: m.team1Score, id: m.team1Id },
                        { name: m.team2Name, score: m.team2Score, id: m.team2Id },
                      ].map((t, i) => (
                        <div
                          key={i}
                          className={cn(
                            'flex items-center justify-between text-sm py-1',
                            t.id === team?.id && 'text-blue font-semibold',
                          )}
                        >
                          <span className="font-body truncate flex-1">{t.name ?? 'TBD'}</span>
                          {m.status === 'finished' && (
                            <span className="font-mono ml-2">{t.score}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
