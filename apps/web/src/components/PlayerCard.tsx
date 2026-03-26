import type { Position } from '@oesm/shared-types';
import { cn } from '../lib/utils';

interface PlayerCardProps {
  position: Position;
  ovr: number;
  name: string;
  form: number;
  morale: number;
  fatigue: number;
  onClick?: () => void;
}

const POSITION_GRADIENTS: Record<Position, string> = {
  top: 'bg-gradient-to-br from-[#1237A8] via-[#2F68FF] to-[#4F3CC4]',
  jungle: 'bg-gradient-to-br from-[#0A5E4A] via-[#0FA88A] to-[#0DD9AA]',
  mid: 'bg-gradient-to-br from-[#0D2F7A] via-[#2563EB] to-[#58A6FF]',
  adc: 'bg-gradient-to-br from-[#7A0D22] via-[#CC2244] to-[#FF4D6D]',
  support: 'bg-gradient-to-br from-[#6A4500] via-[#B8860B] to-[#FFD166]',
};

function statColor(value: number, invert = false) {
  const high = invert ? value >= 7 : value >= 7;
  const low = invert ? value <= 3 : value <= 3;
  if (high) return invert ? 'bg-red/20 text-red' : 'bg-teal/20 text-teal';
  if (low) return invert ? 'bg-teal/20 text-teal' : 'bg-red/20 text-red';
  return 'bg-gold/20 text-gold';
}

export function PlayerCard({ position, ovr, name, form, morale, fatigue, onClick }: PlayerCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'relative w-44 h-60 rounded-panel overflow-hidden cursor-pointer',
        'hover:-translate-y-1 hover:scale-[1.02] transition-transform duration-200',
        'hover:shadow-[0_12px_32px_rgba(0,0,0,.5)]',
        POSITION_GRADIENTS[position],
      )}
    >
      {/* Overlay de brilho */}
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,.12)_0%,transparent_50%,rgba(0,0,0,.2)_100%)]" />

      {/* Topo: posicao + OVR */}
      <div className="relative z-10 flex items-center justify-between p-3">
        <span className="font-display font-bold text-xs uppercase bg-black/50 rounded-pill px-2 py-0.5">
          {position}
        </span>
        <span className="font-display font-black text-2xl">{ovr}</span>
      </div>

      {/* Centro: area de avatar (silhueta) */}
      <div className="relative z-10 flex-1 flex items-center justify-center h-24">
        <div className="w-16 h-16 rounded-full bg-white/15" />
      </div>

      {/* Rodape: nome + pills de estado */}
      <div className="relative z-10 mt-auto bg-black/60 backdrop-blur-sm p-3">
        <p className="font-display font-black text-sm truncate mb-2">{name}</p>
        <div className="flex gap-1.5">
          <span className={cn('text-xs font-mono px-1.5 py-0.5 rounded', statColor(form))}>
            F{form}
          </span>
          <span className={cn('text-xs font-mono px-1.5 py-0.5 rounded', statColor(morale))}>
            M{morale}
          </span>
          <span className={cn('text-xs font-mono px-1.5 py-0.5 rounded', statColor(fatigue, true))}>
            D{fatigue}
          </span>
        </div>
      </div>
    </div>
  );
}
