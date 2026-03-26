import { cn } from '../lib/utils';

interface SeasonEvent {
  name: string;
  startDay: number;
  endDay: number;
  status: 'upcoming' | 'active' | 'finished';
  type: 'split' | 'tournament' | 'break';
}

interface EventListProps {
  events: SeasonEvent[];
}

export function EventList({ events }: EventListProps) {
  const dotColor = {
    split: 'bg-blue',
    tournament: 'bg-orange',
    break: 'bg-purple',
  };
  const statusPill = {
    upcoming: 'text-white/70',
    active: 'text-gold border-gold/30 bg-[rgba(240,192,64,0.1)]',
    finished: 'text-teal',
  };

  return (
    <div className="space-y-2">
      {events.map((event) => (
        <div
          key={event.name}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-btn border border-transparent',
            event.status === 'active' && 'border-gold/30 bg-[rgba(240,192,64,0.1)]',
          )}
        >
          <div className={cn('w-2 h-2 rounded-full', dotColor[event.type],
            event.status === 'active' && 'animate-blink')} />
          <span className="font-body font-semibold text-sm flex-1">{event.name}</span>
          <span className="font-mono text-xs text-white/70">
            D{event.startDay}-{event.endDay}
          </span>
          <span className={cn('text-xs font-body font-bold uppercase', statusPill[event.status])}>
            {event.status === 'active' ? 'AO VIVO' : event.status === 'finished' ? 'FIM' : ''}
          </span>
        </div>
      ))}
    </div>
  );
}
