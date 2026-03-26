import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMyTeam } from '../hooks/use-my-team';
import { useLeagueTable } from '../hooks/use-league-table';
import { Panel } from '../components/ui/Panel';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import api from '../lib/api';

export function League() {
  const navigate = useNavigate();
  const { data: team } = useMyTeam();
  const { data: table, isLoading } = useLeagueTable(team?.leagueId ?? '');
  const [calendar, setCalendar] = useState<any[]>([]);

  useEffect(() => {
    if (team?.leagueId) {
      api.get(`/leagues/${team.leagueId}/calendar`).then(({ data }) => setCalendar(data));
    }
  }, [team?.leagueId]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const posColors = ['text-gold', 'text-white/70', 'text-orange'];

  return (
    <div>
      <h1 className="font-display font-black text-2xl mb-1">{table?.leagueName ?? 'Liga'}</h1>
      <p className="text-white/70 font-body text-sm mb-6">
        {table?.splitName ?? 'Split'} — {table?.phase ?? 'Regular'}
      </p>

      {/* Tabela de classificacao */}
      <Panel className="mb-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-white/70 font-body text-xs uppercase border-b border-line">
              <th className="text-left py-2 px-2">Pos</th>
              <th className="text-left py-2 px-2">Time</th>
              <th className="text-center py-2 px-2">V</th>
              <th className="text-center py-2 px-2">D</th>
              <th className="text-center py-2 px-2">Pts</th>
              <th className="text-center py-2 px-2">Ultimos 5</th>
              <th className="text-right py-2 px-2"></th>
            </tr>
          </thead>
          <tbody>
            {table?.standings?.map((s: any, i: number) => (
              <tr
                key={s.teamId}
                className={cn(
                  'border-b border-line/50 transition-colors',
                  s.teamId === team?.id && 'bg-[rgba(88,166,255,0.12)] border-l-2 border-l-blue',
                )}
              >
                <td className={cn('py-2.5 px-2 font-display font-black', posColors[i] ?? 'text-white/80')}>
                  {i + 1}
                </td>
                <td className="py-2.5 px-2 font-body font-semibold">{s.teamName}</td>
                <td className="py-2.5 px-2 text-center font-mono text-teal">{s.wins}</td>
                <td className="py-2.5 px-2 text-center font-mono text-red">{s.losses}</td>
                <td className="py-2.5 px-2 text-center font-mono font-bold">{s.points}</td>
                <td className="py-2.5 px-2 text-center">
                  <div className="flex justify-center gap-1">
                    {(s.lastFive ?? []).map((r: string, j: number) => (
                      <span
                        key={j}
                        className={cn(
                          'w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold',
                          r === 'W' ? 'bg-teal/20 text-teal' : 'bg-red/20 text-red',
                        )}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-2.5 px-2 text-right">
                  {s.badge && (
                    <span className={cn(
                      'text-xs font-display font-bold uppercase px-2 py-0.5 rounded-pill',
                      s.badge === 'WORLDS' ? 'bg-gold/20 text-gold' : 'bg-blue/20 text-blue',
                    )}>
                      {s.badge}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      {/* Calendario */}
      {calendar.length > 0 && (
        <Panel title="Calendario">
          <div className="space-y-2">
            {calendar.map((round: any) => (
              <div key={round.round} className="border-b border-line/30 pb-2">
                <p className="font-display font-bold text-xs text-white/70 mb-1">
                  Rodada {round.round}
                </p>
                {round.matches?.map((m: any) => (
                  <div
                    key={m.id}
                    onClick={() => m.status === 'finished' && navigate(`/match/${m.id}`)}
                    className={cn(
                      'flex items-center justify-between px-3 py-2 rounded-btn text-sm',
                      m.status === 'finished' && 'cursor-pointer hover:bg-white/5',
                    )}
                  >
                    <span className="font-body flex-1">{m.homeTeam}</span>
                    <span className="font-mono text-white/60 mx-3">
                      {m.status === 'finished' ? `${m.homeScore} - ${m.awayScore}` : 'vs'}
                    </span>
                    <span className="font-body flex-1 text-right">{m.awayTeam}</span>
                    {m.status === 'finished' && (
                      <span className="ml-2 text-xs text-teal">FIM</span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
