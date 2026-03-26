import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';
import api from '../lib/api';

interface League {
  id: string;
  name: string;
  region: string;
  tier: string;
  initialBudget: number;
}

export function Onboarding() {
  const navigate = useNavigate();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/leagues').then(({ data }) => {
      setLeagues(data);
      setLoading(false);
    });
  }, []);

  async function handleConfirm() {
    if (!selected) return;
    setSubmitting(true);
    try {
      await api.post('/season/choose-league', { leagueId: selected });
      navigate('/');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-12">
      <h1 className="font-display font-black text-4xl text-center mb-2">ESCOLHA SUA LIGA</h1>
      <p className="text-center text-white/70 font-body mb-10">Selecione a liga onde voce vai competir</p>

      <div className="grid gap-4 sm:grid-cols-2">
        {leagues.map((league) => (
          <button
            key={league.id}
            onClick={() => setSelected(league.id)}
            className={cn(
              'relative text-left rounded-card p-5 border-2 transition-all duration-200',
              'bg-gradient-to-br from-bg1 to-bg2',
              'hover:-translate-y-1 hover:border-blue/50',
              selected === league.id
                ? 'border-blue shadow-[0_0_24px_rgba(88,166,255,.25)]'
                : 'border-line2',
            )}
          >
            <div className="flex items-center gap-3 mb-3">
              <h3 className="font-display font-black text-lg">{league.name}</h3>
              <span
                className={cn(
                  'text-xs font-display font-bold uppercase px-2 py-0.5 rounded-pill',
                  league.tier === 'major'
                    ? 'bg-gold/20 text-gold'
                    : 'bg-blue/20 text-blue',
                )}
              >
                {league.tier}
              </span>
            </div>
            <p className="font-body text-sm text-white/80 mb-2">{league.region}</p>
            <p className="font-mono text-sm text-gold">
              Orcamento: {league.initialBudget?.toLocaleString()} coins
            </p>
          </button>
        ))}
      </div>

      <div className="flex justify-center mt-10">
        <PrimaryButton
          size="lg"
          disabled={!selected || submitting}
          onClick={handleConfirm}
        >
          {submitting ? 'Confirmando...' : 'Confirmar'}
        </PrimaryButton>
      </div>
    </div>
  );
}
