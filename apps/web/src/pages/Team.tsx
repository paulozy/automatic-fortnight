import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMyTeam } from '../hooks/use-my-team';
import { queryClient } from '../lib/query-client';
import api from '../lib/api';
import { Panel } from '../components/ui/Panel';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { PlayerCard } from '../components/PlayerCard';
import { PlayerDrawer } from '../components/PlayerDrawer';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import type { GameStyle } from '@oesm/shared-types';

const STYLES: { value: GameStyle; label: string }[] = [
  { value: 'aggressive', label: 'Agressivo' },
  { value: 'balanced', label: 'Equilibrado' },
  { value: 'teamfight', label: 'Teamfight' },
  { value: 'splitpush', label: 'Splitpush' },
];

export function Team() {
  const navigate = useNavigate();
  const { data: team, isLoading } = useMyTeam();
  const [drawerPlayer, setDrawerPlayer] = useState<any>(null);

  async function changeStyle(style: GameStyle) {
    await api.patch('/teams/mine/style', { style });
    queryClient.invalidateQueries({ queryKey: ['my-team'] });
  }

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!team) return null;

  const starters = team.players?.filter((p: any) => p.isStarter) ?? [];
  const subs = team.players?.filter((p: any) => !p.isStarter) ?? [];
  const avgOvr = starters.length > 0
    ? Math.round(starters.reduce((sum: number, p: any) => sum + p.overall, 0) / starters.length)
    : 0;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display font-black text-2xl">{team.name}</h1>
          <p className="text-white/70 font-body text-sm">OVR medio: {avgOvr}</p>
        </div>

        <div className="flex items-center gap-2">
          {STYLES.map((s) => (
            <button
              key={s.value}
              onClick={() => changeStyle(s.value)}
              className={cn(
                'px-3 py-1.5 rounded-btn font-body text-sm border transition-colors',
                team.style === s.value
                  ? 'bg-blue/20 text-blue border-blue/30'
                  : 'border-line2 text-white/70 hover:text-white hover:border-white/20',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sinergia */}
      {team.synergy !== undefined && (
        <div className="mb-6 max-w-xs">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-white/80">Sinergia do time</span>
            <span className="font-mono">{team.synergy}%</span>
          </div>
          <div className="h-2 bg-bg3 rounded-full overflow-hidden">
            <div className="h-full bg-teal rounded-full" style={{ width: `${team.synergy}%` }} />
          </div>
        </div>
      )}

      {/* Titulares */}
      <Panel title="Titulares" className="mb-4">
        <div className="flex flex-wrap gap-3">
          {starters.map((p: any) => (
            <PlayerCard
              key={p.id}
              position={p.position}
              ovr={p.overall}
              name={p.nickname}
              form={p.form}
              morale={p.morale}
              fatigue={p.fatigue}
              onClick={() => setDrawerPlayer(p)}
            />
          ))}
          {starters.length < 5 && (
            <button
              onClick={() => navigate('/market')}
              className="w-44 h-60 rounded-panel border-2 border-dashed border-line2 flex items-center justify-center text-white/60 hover:text-blue hover:border-blue/30 transition-colors"
            >
              <span className="font-body text-sm">+ Ir ao Mercado</span>
            </button>
          )}
        </div>
      </Panel>

      {/* Substitutos */}
      <Panel title="Substitutos">
        <div className="flex flex-wrap gap-3">
          {subs.length > 0 ? (
            subs.map((p: any) => (
              <div key={p.id} className="opacity-75">
                <PlayerCard
                  position={p.position}
                  ovr={p.overall}
                  name={p.nickname}
                  form={p.form}
                  morale={p.morale}
                  fatigue={p.fatigue}
                  onClick={() => setDrawerPlayer(p)}
                />
              </div>
            ))
          ) : (
            <p className="text-white/70 text-sm py-4">Nenhum substituto no elenco</p>
          )}
        </div>
      </Panel>

      <PlayerDrawer player={drawerPlayer} onClose={() => setDrawerPlayer(null)} />
    </div>
  );
}
