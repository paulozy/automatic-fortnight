import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoldButton } from '../components/ui/GoldButton';
import { Panel } from '../components/ui/Panel';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import api from '../lib/api';

export function SeasonEnd() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/season/summary').then(({ data }) => {
      setSummary(data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="max-w-2xl mx-auto py-12 text-center">
      {/* Fundo glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,144,82,0.1),transparent_60%)] pointer-events-none" />

      {/* Trofeu */}
      <div className="text-6xl mb-6">
        {summary.finalPosition === 1 ? '🏆' : summary.qualifiedForWorlds ? '🌟' : '🎮'}
      </div>

      <h1 className="font-display font-black text-3xl mb-2">TEMPORADA ENCERRADA</h1>

      {summary.qualifiedForWorlds && (
        <p className="font-display font-bold text-gold text-lg mb-4">
          Voce classificou para o Worlds!
        </p>
      )}

      {/* Ranking final */}
      <Panel title="Classificacao Final" className="text-left mb-6">
        {summary.standings?.map((s: any, i: number) => (
          <div
            key={s.teamId}
            className={cn(
              'flex items-center gap-3 py-2 text-sm',
              s.isUser && 'bg-blue/10 rounded-btn px-2 border-l-2 border-blue',
            )}
          >
            <span className={cn(
              'font-display font-black w-6',
              i === 0 ? 'text-gold' : i === 1 ? 'text-white/70' : i === 2 ? 'text-orange' : 'text-white/70',
            )}>
              #{i + 1}
            </span>
            <span className="font-body flex-1">{s.teamName}</span>
            <span className="font-mono text-white/80">{s.points}pts</span>
          </div>
        ))}
      </Panel>

      {/* Conquistas */}
      {summary.achievements?.length > 0 && (
        <Panel title="Conquistas" className="text-left mb-6">
          <div className="flex flex-wrap gap-2">
            {summary.achievements.map((a: any) => (
              <span
                key={a.name}
                className="px-3 py-1.5 rounded-pill bg-gold/10 border border-gold/30 text-gold text-sm font-display font-bold"
              >
                {a.name}
              </span>
            ))}
          </div>
        </Panel>
      )}

      {/* Prestigio */}
      {summary.xpGained !== undefined && (
        <div className="mb-8">
          <p className="text-white/70 font-body text-sm mb-1">Prestigio ganho</p>
          <p className="font-display font-black text-2xl text-gold">+{summary.xpGained} XP</p>
          {summary.level !== undefined && (
            <p className="text-white/80 font-body text-sm">Nivel {summary.level}</p>
          )}
        </div>
      )}

      <GoldButton onClick={() => navigate('/onboarding')}>
        Escolher Nova Liga
      </GoldButton>
    </div>
  );
}
