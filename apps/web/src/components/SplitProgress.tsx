import { cn } from '../lib/utils';

interface Split {
  number: number;
  status: string;
}

interface SplitProgressProps {
  splits: Split[];
}

export function SplitProgress({ splits }: SplitProgressProps) {
  return (
    <div className="flex">
      {splits.map((split, i) => {
        const isActive = split.status === 'regular' || split.status === 'playoffs';
        const isDone = split.status === 'finished';

        return (
          <button
            key={split.number}
            className={cn(
              'px-4 py-1.5 font-display font-bold text-sm border border-line2 transition-colors',
              i === 0 && 'rounded-l-pill',
              i === splits.length - 1 && 'rounded-r-pill',
              isDone && 'bg-teal/20 text-teal border-teal/30',
              isActive && 'bg-blue/20 text-blue border-blue/30 animate-blink',
              !isDone && !isActive && 'bg-bg2 text-white/70',
            )}
          >
            S{split.number}
          </button>
        );
      })}
    </div>
  );
}
