import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useSeason } from '../hooks/use-season';
import { useMyTeam } from '../hooks/use-my-team';
import { SplitProgress } from './SplitProgress';
import { CoinsDisplay } from './ui/CoinsDisplay';
import { cn } from '../lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Dashboard' },
  { to: '/team', label: 'Elenco' },
  { to: '/league', label: 'Liga' },
  { to: '/market', label: 'Mercado' },
];

export function Topbar() {
  const user = useAuthStore((s) => s.user);
  const { data: season } = useSeason();
  const { data: team } = useMyTeam();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-50 bg-[rgba(13,17,23,0.95)] backdrop-blur-xl border-b border-line">
      <div className="mx-auto max-w-7xl flex items-center justify-between px-4 h-14">
        {/* Logo */}
        <Link to="/" className="font-display font-black text-xl tracking-wide">
          ESPORTS<span className="text-blue">MGR</span>
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-1 ml-6">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                'px-3 py-1.5 rounded-btn font-body font-semibold text-sm transition-colors',
                location.pathname === link.to
                  ? 'bg-blue/15 text-blue'
                  : 'text-white/80 hover:text-white hover:bg-white/5',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Split progress (centro) */}
        <div className="hidden lg:flex flex-1 justify-center">
          {season?.splits && <SplitProgress splits={season.splits} />}
        </div>

        {/* Direita: coins + avatar */}
        <div className="flex items-center gap-3">
          {team && <CoinsDisplay amount={team.coins ?? 0} />}
          <div className="w-8 h-8 rounded-full bg-bg3 flex items-center justify-center font-display font-bold text-sm">
            {user?.username?.[0]?.toUpperCase()}
          </div>
        </div>
      </div>
    </header>
  );
}
