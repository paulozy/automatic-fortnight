import { useNavigate } from 'react-router-dom';
import { useMyTeam } from '../hooks/use-my-team';
import { useSeason } from '../hooks/use-season';
import { useLeagueTable } from '../hooks/use-league-table';
import { Panel } from '../components/ui/Panel';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { PlayerCard } from '../components/PlayerCard';
import { TeamShield } from '../components/TeamShield';
import { WinProbBar } from '../components/WinProbBar';
import { EventList } from '../components/EventList';
import { MissionRow } from '../components/MissionRow';
import { StreakDay } from '../components/StreakDay';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export function Dashboard() {
  const navigate = useNavigate();
  const { data: team, isLoading: teamLoading } = useMyTeam();
  const { data: season } = useSeason();
  const { data: table } = useLeagueTable(team?.leagueId ?? '');

  if (teamLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!team) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <p className="font-body text-white/80">Nenhum time encontrado.</p>
        <PrimaryButton onClick={() => navigate('/onboarding')}>Escolher Liga</PrimaryButton>
      </div>
    );
  }

  const myPosition = table?.standings?.findIndex((s: any) => s.teamId === team.id);
  const nextMatch = team.nextMatch;
  const starters = team.players?.filter((p: any) => p.isStarter) ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Col 1, Row 1 — Club Card */}
      <Panel title={team.name}>
        <div className="flex items-center gap-4 mb-4">
          <TeamShield
            letter={team.name?.[0] ?? '?'}
            gradient="bg-gradient-to-br from-blue to-purple"
            size="lg"
          />
          <div>
            <div className="flex gap-4 text-sm font-mono">
              <span className="text-teal">{team.wins ?? 0}V</span>
              <span className="text-red">{team.losses ?? 0}D</span>
            </div>
            {myPosition !== undefined && myPosition >= 0 && (
              <p className="text-white/70 text-sm mt-1">#{myPosition + 1} na liga</p>
            )}
          </div>
        </div>
        {team.synergy !== undefined && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-white/80">Sinergia</span>
              <span className="font-mono">{team.synergy}%</span>
            </div>
            <div className="h-2 bg-bg3 rounded-full overflow-hidden">
              <div className="h-full bg-teal rounded-full" style={{ width: `${team.synergy}%` }} />
            </div>
          </div>
        )}
      </Panel>

      {/* Col 2, Row 1 — Match Hero */}
      <Panel title="Proxima Partida">
        {nextMatch ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-6">
              <TeamShield
                letter={team.name?.[0] ?? '?'}
                gradient="bg-gradient-to-br from-blue to-purple"
              />
              <span className="font-display font-black text-xl text-white/60">vs</span>
              <TeamShield
                letter={nextMatch.opponentName?.[0] ?? '?'}
                gradient="bg-gradient-to-br from-red to-orange"
              />
            </div>
            <p className="font-body text-sm text-white/80">{nextMatch.opponentName}</p>
            {nextMatch.winProbability !== undefined && (
              <WinProbBar you={nextMatch.winProbability} opp={100 - nextMatch.winProbability} />
            )}
            <PrimaryButton size="sm" onClick={() => navigate(`/match/${nextMatch.id}`)}>
              Ver Partida
            </PrimaryButton>
          </div>
        ) : (
          <p className="text-white/70 text-sm text-center py-4">Nenhuma partida agendada</p>
        )}
      </Panel>

      {/* Col 3, Row 1-2 — Season Tracker */}
      <Panel title="Temporada" className="lg:row-span-2">
        {season ? (
          <>
            <div className="mb-4">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/80">Dia {season.currentDay}</span>
                <span className="font-mono text-white/70">{season.currentDay}/241</span>
              </div>
              <div className="h-2 bg-bg3 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue rounded-full"
                  style={{ width: `${(season.currentDay / 241) * 100}%` }}
                />
              </div>
            </div>
            {season.events && <EventList events={season.events} />}
          </>
        ) : (
          <p className="text-white/70 text-sm">Carregando temporada...</p>
        )}
      </Panel>

      {/* Col 1-2, Row 2 — Roster Strip */}
      <Panel title="Titulares" className="lg:col-span-2" action={
        <button onClick={() => navigate('/team')} className="text-blue text-sm font-body hover:underline">
          Ver elenco
        </button>
      }>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {starters.length > 0 ? (
            starters.map((p: any) => (
              <PlayerCard
                key={p.id}
                position={p.position}
                ovr={p.overall}
                name={p.nickname}
                form={p.form}
                morale={p.morale}
                fatigue={p.fatigue}
              />
            ))
          ) : (
            <p className="text-white/70 text-sm py-8">Nenhum titular definido</p>
          )}
        </div>
      </Panel>

      {/* Col 1, Row 3 — Missoes placeholder */}
      <Panel title="Missoes">
        <div className="space-y-2">
          <MissionRow />
          <MissionRow />
          <MissionRow />
        </div>
      </Panel>

      {/* Col 2, Row 3 — Streak placeholder */}
      <Panel title="Streak Diario">
        <StreakDay />
      </Panel>

      {/* Col 3, Row 3 — Caminho ao Worlds */}
      <Panel title="Caminho ao Worlds">
        {table?.standings ? (
          <div className="space-y-2">
            {table.standings.slice(0, 4).map((s: any, i: number) => (
              <div
                key={s.teamId}
                className={`flex items-center gap-2 text-sm px-2 py-1 rounded ${
                  s.teamId === team.id ? 'bg-blue/10 border-l-2 border-blue' : ''
                }`}
              >
                <span className="font-mono text-white/70 w-5">#{i + 1}</span>
                <span className="font-body flex-1 truncate">{s.teamName}</span>
                <span className="font-mono text-white/80">{s.points}pts</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/70 text-sm">Classificacao indisponivel</p>
        )}
      </Panel>
    </div>
  );
}
