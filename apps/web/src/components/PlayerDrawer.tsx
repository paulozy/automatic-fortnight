interface PlayerDrawerProps {
  player: {
    nickname: string;
    position: string;
    earlyGame: number;
    midGame: number;
    lateGame: number;
    consistency: number;
    adaptation: number;
    form: number;
    morale: number;
    fatigue: number;
    potential: string;
    marketValue: number;
  } | null;
  onClose: () => void;
}

export function PlayerDrawer({ player, onClose }: PlayerDrawerProps) {
  if (!player) return null;

  const attrs = [
    { label: 'Early Game', value: player.earlyGame },
    { label: 'Mid Game', value: player.midGame },
    { label: 'Late Game', value: player.lateGame },
    { label: 'Consistency', value: player.consistency },
    { label: 'Adaptation', value: player.adaptation },
  ];

  const states = [
    { label: 'Form', value: player.form },
    { label: 'Morale', value: player.morale },
    { label: 'Fatigue', value: player.fatigue },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-80 bg-bg1 border-l border-line2 p-6 overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/70 hover:text-white">
          X
        </button>

        <h2 className="font-display font-black text-xl mb-1">{player.nickname}</h2>
        <p className="font-body text-white/80 uppercase text-sm mb-6">{player.position}</p>

        <h4 className="font-display font-bold text-sm text-white/80 mb-3">ATRIBUTOS</h4>
        {attrs.map((attr) => (
          <div key={attr.label} className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="font-body">{attr.label}</span>
              <span className="font-mono">{attr.value}</span>
            </div>
            <div className="h-2 bg-bg3 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue rounded-full transition-all"
                style={{ width: `${attr.value}%` }}
              />
            </div>
          </div>
        ))}

        <h4 className="font-display font-bold text-sm text-white/80 mt-6 mb-3">ESTADO</h4>
        {states.map((s) => (
          <div key={s.label} className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="font-body">{s.label}</span>
              <span className="font-mono">{s.value}/10</span>
            </div>
            <div className="h-2 bg-bg3 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${s.value * 10}%`,
                  backgroundColor: s.value >= 7 ? '#00DDB4' : s.value <= 3 ? '#FF4D6D' : '#FFD166',
                }}
              />
            </div>
          </div>
        ))}

        <div className="mt-6 pt-4 border-t border-line">
          <div className="flex justify-between text-sm">
            <span className="font-body text-white/80">Potencial</span>
            <span className="font-display font-bold text-gold">{player.potential}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="font-body text-white/80">Valor de mercado</span>
            <span className="font-mono text-gold">{player.marketValue.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
