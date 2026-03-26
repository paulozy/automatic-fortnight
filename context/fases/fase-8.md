# Fase 8 — Frontend: Todas as Telas

**Status:** Pendente
**Objetivo:** Fluxo completo jogavel no browser com identidade visual de jogo, nao de dashboard corporativo.
**Criterio de conclusao:** Todas as telas funcionais consumindo a API, com a linguagem visual definida aplicada de forma consistente.

---

## Estrutura de Arquivos

```
apps/web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts                    # NOVO: custom theme (cores, fontes, radius)
├── src/
│   ├── main.tsx                          # ATUALIZAR: entry point com providers
│   ├── App.tsx                           # NOVO: router root
│   ├── globals.css                       # NOVO: CSS variables, grain overlay, animacoes
│   ├── lib/
│   │   ├── api.ts                        # NOVO: instancia axios com interceptors JWT
│   │   ├── query-client.ts              # NOVO: React Query client config
│   │   └── utils.ts                      # NOVO: cn() helper (clsx + twMerge)
│   ├── stores/
│   │   ├── auth.store.ts                # NOVO: Zustand — accessToken, user, isAuthenticated
│   │   └── ui.store.ts                  # NOVO: Zustand — activeModal, toasts
│   ├── hooks/
│   │   ├── use-my-team.ts               # NOVO: React Query — GET /teams/mine
│   │   ├── use-league-table.ts          # NOVO: React Query — GET /leagues/:id/table
│   │   ├── use-match-result.ts          # NOVO: React Query — GET /splits/:id/matches
│   │   ├── use-tournament.ts            # NOVO: React Query — GET /tournaments/:id
│   │   ├── use-season.ts               # NOVO: React Query — GET /season/current
│   │   ├── use-market-players.ts        # NOVO: React Query — GET /market/players
│   │   └── use-transfer-history.ts      # NOVO: React Query — GET /market/history
│   ├── components/
│   │   ├── ui/
│   │   │   ├── PrimaryButton.tsx        # NOVO
│   │   │   ├── GoldButton.tsx           # NOVO
│   │   │   ├── Panel.tsx                # NOVO
│   │   │   ├── CoinsDisplay.tsx         # NOVO
│   │   │   └── LoadingSpinner.tsx       # NOVO
│   │   ├── PlayerCard.tsx               # NOVO: card colecionavel por posicao
│   │   ├── TeamShield.tsx               # NOVO: escudo hexagonal com gradiente
│   │   ├── SplitProgress.tsx            # NOVO: S1/S2/S3 progress bar
│   │   ├── EventList.tsx                # NOVO: lista de eventos da temporada
│   │   ├── WinProbBar.tsx               # NOVO: barra de probabilidade de vitoria
│   │   ├── MissionRow.tsx               # NOVO: linha de missao (placeholder Fase 9)
│   │   ├── StreakDay.tsx                # NOVO: celula de streak (placeholder Fase 9)
│   │   ├── Topbar.tsx                   # NOVO: barra superior global
│   │   ├── ProtectedRoute.tsx           # NOVO: wrapper de rota autenticada
│   │   └── PlayerDrawer.tsx             # NOVO: drawer lateral com atributos detalhados
│   └── pages/
│       ├── Login.tsx                    # NOVO
│       ├── Register.tsx                 # NOVO
│       ├── Onboarding.tsx               # NOVO: escolha de liga
│       ├── Dashboard.tsx                # NOVO: tela principal
│       ├── Team.tsx                     # NOVO: elenco
│       ├── League.tsx                   # NOVO: classificacao + calendario
│       ├── Match.tsx                    # NOVO: resultado de partida
│       ├── Market.tsx                   # NOVO: mercado de jogadores
│       ├── Tournament.tsx               # NOVO: bracket de torneio
│       └── SeasonEnd.tsx                # NOVO: fim de temporada
```

---

## Dependencias a Instalar

```bash
# Runtime
npm install --workspace=apps/web react-router-dom@7 @tanstack/react-query@5 zustand@5 axios clsx tailwind-merge

# Dev
npm install --workspace=apps/web -D @tailwindcss/vite
```

**Justificativas:**
- `react-router-dom@7` — roteamento SPA, suporte a loaders/actions
- `@tanstack/react-query@5` — cache de dados do servidor, invalidacao automatica, refetch on focus
- `zustand@5` — state management leve para auth e UI (substitui Context API verboso)
- `axios` — HTTP client com interceptors para JWT refresh automatico
- `clsx` + `tailwind-merge` — composicao segura de classes Tailwind (evita conflitos)
- `@tailwindcss/vite` — integracao Vite nativa do TailwindCSS v4

---

## Tarefa 1 — Setup tecnico e Design System

### 1.1 — `vite.config.ts`

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
```

Proxy para `/api` evita problemas de CORS em dev e simplifica o client HTTP.

### 1.2 — `tailwind.config.ts`

```ts
import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0A0C18',
        bg1: '#0F1120',
        bg2: '#141728',
        bg3: '#1A1F36',
        bg4: '#212745',
        line: 'rgba(255,255,255,0.07)',
        line2: 'rgba(255,255,255,0.13)',
        blue: '#4F8EFF',
        teal: '#00DDB4',
        gold: '#FFD166',
        gold2: '#B8860B',
        red: '#FF4D6D',
        purple: '#A78BFA',
        orange: '#FF9052',
        green: '#3DDC84',
      },
      fontFamily: {
        display: ['Exo 2', 'sans-serif'],
        body: ['Rajdhani', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        card: '18px',
        panel: '14px',
        btn: '8px',
        pill: '20px',
      },
    },
  },
  plugins: [],
} satisfies Config;
```

### 1.3 — `src/globals.css`

```css
@import 'tailwindcss';
@import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@700;800;900&family=JetBrains+Mono:wght@500&family=Rajdhani:wght@500;600;700&display=swap');

/* Grain overlay — textura sutil que diferencia do visual "liso de SaaS" */
body::after {
  content: '';
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 999;
  opacity: 0.025;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");
}

/* Animacao: ponto ao vivo */
@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.animate-blink {
  animation: blink 2s ease-in-out infinite;
}
```

### 1.4 — `index.html`

Atualizar o `<head>` existente para incluir as fontes e meta viewport:

```html
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Esports Manager</title>
  </head>
  <body class="bg-bg text-white font-body antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

---

## Tarefa 2 — Infraestrutura (lib, stores, hooks)

### 2.1 — `src/lib/utils.ts`

```ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

### 2.2 — `src/lib/api.ts`

```ts
import axios from 'axios';
import { useAuthStore } from '../stores/auth.store';

const api = axios.create({
  baseURL: '/api',
});

// Interceptor: injeta access token em toda request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor: refresh automatico em 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const { data } = await axios.post('/api/auth/refresh');
        useAuthStore.getState().setAccessToken(data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        useAuthStore.getState().logout();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export default api;
```

### 2.3 — `src/lib/query-client.ts`

```ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // 30s default
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});
```

### 2.4 — `src/stores/auth.store.ts`

```ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  user: { id: string; username: string; email: string } | null;
  isAuthenticated: boolean;
  setAccessToken: (token: string) => void;
  setUser: (user: AuthState['user']) => void;
  login: (token: string, user: AuthState['user']) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      setAccessToken: (token) => set({ accessToken: token }),
      setUser: (user) => set({ user }),
      login: (token, user) =>
        set({ accessToken: token, user, isAuthenticated: true }),
      logout: () =>
        set({ accessToken: null, user: null, isAuthenticated: false }),
    }),
    { name: 'oesm-auth' },
  ),
);
```

### 2.5 — `src/stores/ui.store.ts`

```ts
import { create } from 'zustand';

interface UIState {
  activeModal: string | null;
  openModal: (id: string) => void;
  closeModal: () => void;
}

export const useUIStore = create<UIState>()((set) => ({
  activeModal: null,
  openModal: (id) => set({ activeModal: id }),
  closeModal: () => set({ activeModal: null }),
}));
```

### 2.6 — React Query Hooks (`src/hooks/`)

Cada hook encapsula uma query do React Query consumindo a API. Padrao:

**`use-my-team.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useMyTeam() {
  return useQuery({
    queryKey: ['my-team'],
    queryFn: () => api.get('/teams/mine').then((r) => r.data),
    staleTime: 30_000,
  });
}
```

**`use-league-table.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useLeagueTable(leagueId: string) {
  return useQuery({
    queryKey: ['league-table', leagueId],
    queryFn: () => api.get(`/leagues/${leagueId}/table`).then((r) => r.data),
    staleTime: 60_000,
    enabled: !!leagueId,
  });
}
```

**`use-match-result.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useMatchResult(matchId: string) {
  return useQuery({
    queryKey: ['match', matchId],
    queryFn: () => api.get(`/leagues/splits/${matchId}/matches`).then((r) => r.data),
    staleTime: Infinity, // resultado de partida e imutavel
    enabled: !!matchId,
  });
}
```

**`use-tournament.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useTournament(tournamentId: string) {
  return useQuery({
    queryKey: ['tournament', tournamentId],
    queryFn: () => api.get(`/tournaments/${tournamentId}`).then((r) => r.data),
    staleTime: 30_000,
    enabled: !!tournamentId,
  });
}

export function useTournamentBracket(tournamentId: string) {
  return useQuery({
    queryKey: ['tournament-bracket', tournamentId],
    queryFn: () => api.get(`/tournaments/${tournamentId}/bracket`).then((r) => r.data),
    staleTime: 30_000,
    enabled: !!tournamentId,
  });
}
```

**`use-season.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useSeason() {
  return useQuery({
    queryKey: ['season-current'],
    queryFn: () => api.get('/season/current').then((r) => r.data),
    staleTime: 60_000,
  });
}
```

**`use-market-players.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

interface MarketFilters {
  position?: string;
  minOverall?: number;
  maxOverall?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export function useMarketPlayers(filters: MarketFilters = {}) {
  return useQuery({
    queryKey: ['market-players', filters],
    queryFn: () => api.get('/market/players', { params: filters }).then((r) => r.data),
    staleTime: 30_000,
  });
}
```

**`use-transfer-history.ts`**
```ts
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export function useTransferHistory() {
  return useQuery({
    queryKey: ['transfer-history'],
    queryFn: () => api.get('/market/history').then((r) => r.data),
    staleTime: 30_000,
  });
}
```

---

## Tarefa 3 — Entry Point e Router

### 3.1 — `src/main.tsx`

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { App } from './App';
import './globals.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
```

### 3.2 — `src/App.tsx`

```tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Topbar } from './components/Topbar';

import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';
import { Team } from './pages/Team';
import { League } from './pages/League';
import { Match } from './pages/Match';
import { Market } from './pages/Market';
import { Tournament } from './pages/Tournament';
import { SeasonEnd } from './pages/SeasonEnd';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rotas publicas */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Rotas protegidas (com Topbar) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="/team" element={<Team />} />
          <Route path="/league" element={<League />} />
          <Route path="/match/:id" element={<Match />} />
          <Route path="/market" element={<Market />} />
          <Route path="/tournament/:id" element={<Tournament />} />
          <Route path="/season-end" element={<SeasonEnd />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
```

### 3.3 — `src/components/ProtectedRoute.tsx`

```tsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { Topbar } from './Topbar';

export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      <Topbar />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </>
  );
}
```

---

## Tarefa 4 — Componentes Base

### 4.1 — `PrimaryButton`

```tsx
interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function PrimaryButton({ children, size = 'md', className, ...props }: PrimaryButtonProps) {
  const sizes = {
    sm: 'px-4 py-1.5 text-sm',
    md: 'px-6 py-2.5 text-base',
    lg: 'px-8 py-3.5 text-lg',
  };

  return (
    <button
      className={cn(
        'font-display font-black tracking-wider uppercase',
        'bg-gradient-to-r from-[#1A56DB] to-blue rounded-btn',
        'shadow-[0_4px_18px_rgba(79,142,255,.35),inset_0_1px_0_rgba(255,255,255,.15)]',
        'hover:shadow-[0_8px_28px_rgba(79,142,255,.5)] hover:-translate-y-0.5',
        'transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed',
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
```

### 4.2 — `GoldButton`

Mesmo padrao do PrimaryButton mas com gradiente gold e texto escuro:

```tsx
export function GoldButton({ children, ...props }: PrimaryButtonProps) {
  return (
    <button
      className={cn(
        'font-display font-black tracking-wider uppercase',
        'bg-gradient-to-br from-gold2 to-gold text-[#1A1000] rounded-btn',
        'shadow-[0_4px_14px_rgba(255,209,102,.25)]',
        'hover:shadow-[0_8px_24px_rgba(255,209,102,.4)] hover:-translate-y-0.5',
        'transition-all duration-150 px-6 py-2.5',
      )}
      {...props}
    >
      {children}
    </button>
  );
}
```

### 4.3 — `Panel`

```tsx
interface PanelProps {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Panel({ title, action, children, className }: PanelProps) {
  return (
    <div className={cn('bg-bg1 border border-line2 rounded-card p-4', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3">
          {title && <h3 className="font-display font-black text-lg">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
```

### 4.4 — `CoinsDisplay`

```tsx
interface CoinsDisplayProps {
  amount: number;
}

export function CoinsDisplay({ amount }: CoinsDisplayProps) {
  return (
    <div className="flex items-center gap-2 bg-[rgba(255,209,102,0.1)] border border-gold/30 rounded-pill px-3 py-1">
      {/* Coin ball */}
      <div className="w-5 h-5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#ffe08a,#c9920a)]" />
      <span className="font-display font-bold text-gold">{amount.toLocaleString()}</span>
    </div>
  );
}
```

### 4.5 — `PlayerCard`

Card estilo colecionavel com gradiente por posicao:

```tsx
import type { Position } from '@oesm/shared-types';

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
  mid: 'bg-gradient-to-br from-[#0D2F7A] via-[#1A56DB] to-[#4F8EFF]',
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
        <span className="font-display font-bold text-xs uppercase bg-black/30 rounded-pill px-2 py-0.5">
          {position}
        </span>
        <span className="font-display font-black text-2xl">{ovr}</span>
      </div>

      {/* Centro: area de avatar (silhueta) */}
      <div className="relative z-10 flex-1 flex items-center justify-center h-24">
        <div className="w-16 h-16 rounded-full bg-white/10" />
      </div>

      {/* Rodape: nome + pills de estado */}
      <div className="relative z-10 mt-auto bg-black/45 backdrop-blur-sm p-3">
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
```

### 4.6 — `TeamShield`

```tsx
interface TeamShieldProps {
  letter: string;
  gradient: string;
  size?: 'sm' | 'md' | 'lg';
}

export function TeamShield({ letter, gradient, size = 'md' }: TeamShieldProps) {
  const sizes = { sm: 'w-10 h-12', md: 'w-14 h-16', lg: 'w-20 h-24' };
  const fonts = { sm: 'text-lg', md: 'text-2xl', lg: 'text-4xl' };

  return (
    <div
      className={cn(
        sizes[size],
        'flex items-center justify-center font-display font-black',
        fonts[size],
        gradient,
      )}
      style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}
    >
      {letter}
    </div>
  );
}
```

### 4.7 — `SplitProgress`

```tsx
interface Split {
  number: number;
  status: string; // 'scheduled' | 'regular' | 'playoffs' | 'finished'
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
              !isDone && !isActive && 'bg-bg2 text-white/40',
            )}
          >
            S{split.number}
          </button>
        );
      })}
    </div>
  );
}
```

### 4.8 — `EventList`

```tsx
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
    upcoming: 'text-white/40',
    active: 'text-gold border-gold/30 bg-[rgba(255,209,102,0.05)]',
    finished: 'text-teal',
  };

  return (
    <div className="space-y-2">
      {events.map((event) => (
        <div
          key={event.name}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-btn border border-transparent',
            event.status === 'active' && 'border-gold/30 bg-[rgba(255,209,102,0.05)]',
          )}
        >
          <div className={cn('w-2 h-2 rounded-full', dotColor[event.type],
            event.status === 'active' && 'animate-blink')} />
          <span className="font-body font-semibold text-sm flex-1">{event.name}</span>
          <span className="font-mono text-xs text-white/40">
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
```

### 4.9 — `WinProbBar`

```tsx
interface WinProbBarProps {
  you: number; // 0-100
  opp: number; // 0-100
}

export function WinProbBar({ you, opp }: WinProbBarProps) {
  return (
    <div className="w-full">
      <div className="flex justify-between mb-1">
        <span className="font-display font-black text-teal">{you}%</span>
        <span className="font-display font-black text-red/50">{opp}%</span>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-[#1A56DB] to-teal transition-all duration-500"
          style={{ width: `${you}%` }}
        />
        <div
          className="bg-red/35 transition-all duration-500"
          style={{ width: `${opp}%` }}
        />
      </div>
    </div>
  );
}
```

### 4.10 — `Topbar`

```tsx
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useSeason } from '../hooks/use-season';
import { useMyTeam } from '../hooks/use-my-team';
import { SplitProgress } from './SplitProgress';
import { CoinsDisplay } from './ui/CoinsDisplay';

export function Topbar() {
  const user = useAuthStore((s) => s.user);
  const { data: season } = useSeason();
  const { data: team } = useMyTeam();

  return (
    <header className="sticky top-0 z-50 bg-[rgba(10,12,24,0.92)] backdrop-blur-xl border-b border-line">
      <div className="mx-auto max-w-7xl flex items-center justify-between px-4 h-14">
        {/* Logo */}
        <Link to="/" className="font-display font-black text-xl tracking-wide">
          ESPORTS<span className="text-blue">MGR</span>
        </Link>

        {/* Split progress (centro) */}
        {season?.splits && <SplitProgress splits={season.splits} />}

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
```

### 4.11 — `PlayerDrawer`

Drawer lateral que abre ao clicar em um PlayerCard, mostrando os 9 atributos em barras:

```tsx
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
        <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white">
          X
        </button>

        <h2 className="font-display font-black text-xl mb-1">{player.nickname}</h2>
        <p className="font-body text-white/50 uppercase text-sm mb-6">{player.position}</p>

        <h4 className="font-display font-bold text-sm text-white/60 mb-3">ATRIBUTOS</h4>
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

        <h4 className="font-display font-bold text-sm text-white/60 mt-6 mb-3">ESTADO</h4>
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
            <span className="font-body text-white/50">Potencial</span>
            <span className="font-display font-bold text-gold">{player.potential}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="font-body text-white/50">Valor de mercado</span>
            <span className="font-mono text-gold">{player.marketValue.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
```

### 4.12 — `MissionRow` e `StreakDay` (placeholders para Fase 9)

Estes componentes serao criados com layout funcional mas exibirao dados mockados enquanto a API de Daily Login e Missions nao estiver implementada (Fase 9). Cada um tera uma propriedade `disabled` ou banner "Em breve" para indicar que a funcionalidade ainda nao esta ativa.

```tsx
// MissionRow — placeholder visual
export function MissionRow() {
  return (
    <div className="flex items-center gap-3 px-3 py-3 bg-bg1 border border-line rounded-btn opacity-50">
      <div className="w-8 h-8 rounded bg-bg3" />
      <div className="flex-1">
        <p className="font-body text-sm">Missoes diarias (em breve)</p>
        <div className="h-1.5 bg-bg3 rounded-full mt-1 w-3/4" />
      </div>
      <span className="font-mono text-xs text-gold">---</span>
    </div>
  );
}

// StreakDay — placeholder visual
export function StreakDay() {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="w-10 h-10 rounded-btn bg-bg2 border border-line flex items-center justify-center">
          <span className="font-mono text-xs text-white/30">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}
```

---

## Tarefa 5 — Paginas

### 5.1 — `/login` e `/register`

**Layout:** Fundo `bg` com radial gradient central sutil. Card centralizado `bg1` com logo no topo.

**Fluxo:**
- Login: `POST /auth/login` → recebe `{ accessToken, user }` → chama `authStore.login()` → redireciona para `/`
- Register: `POST /auth/register` → redireciona para `/login` com mensagem de sucesso
- Se usuario ja tem time: redireciona para `/`
- Se usuario autenticado mas sem time: redireciona para `/onboarding`

**Elementos:**
- Inputs com fundo `bg2`, borda `line2`, foco em `blue`
- `<PrimaryButton>` para submit
- Link alternando entre login/registro

### 5.2 — `/onboarding` — Escolha de Liga

**Layout:** Titulo grande "ESCOLHA SUA LIGA" em `Exo 2` 900.

**Dados:** `GET /leagues` (lista ligas disponiveis para a temporada)

**Elementos:**
- Grid de cards de liga (CBLOL inicialmente, preparado para multiplas)
- Cada card: banner com gradiente da regiao, nome, pais, tier badge (MAJOR gold / MINOR blue), orcamento inicial
- Hover: `border-color: blue`, `translateY(-3px)`
- Selecionado: borda azul espessa + glow
- `<PrimaryButton>` "CONFIRMAR" que chama `POST /season/choose-league`
- Apos confirmar: redireciona para `/`

### 5.3 — `/` — Dashboard

**Layout:** Grid responsivo 3 colunas (col-1 / col-2 / col-3).

**Dados:** `useMyTeam()`, `useSeason()`, `useLeagueTable()`

**Grid:**

| Posicao | Componente | Descricao |
|---------|-----------|-----------|
| Col 1, Row 1 | **Club Card** | Panel com banner gradiente do time, nome, stats V/D/posicao, barra de sinergia |
| Col 2, Row 1 | **Match Hero** | Proximo jogo ou ultimo resultado: `<TeamShield>` x `<TeamShield>`, `<WinProbBar>`, estilo de jogo, `<PrimaryButton>` "VER PARTIDA" |
| Col 3, Row 1-2 | **Season Tracker** | Dia atual com barra de progresso (dia/241) + `<EventList>` com eventos da temporada |
| Col 1-2, Row 2 | **Roster Strip** | 5 `<PlayerCard>` dos titulares em linha horizontal |
| Col 1, Row 3 | **Missoes** | 3x `<MissionRow>` placeholder |
| Col 2, Row 3 | **Streak** | `<StreakDay>` placeholder |
| Col 3, Row 3 | **Caminho ao Worlds** | Mini progresso do time: classificacao/posicao nos splits, vagas internacionais |

**Interacoes:**
- Click no Match Hero → navega para `/match/:id`
- Click no Roster Strip → navega para `/team`
- Click no Season Tracker → detalhes inline ou scroll

### 5.4 — `/team` — Elenco

**Layout:** Header + grid de PlayerCards + secao de substitutos.

**Dados:** `useMyTeam()` (inclui `players` com atributos)

**Elementos:**
- Header: nome do time, nota media OVR, dropdown de estilo de jogo (aggressive/balanced/teamfight/splitpush via `PATCH /teams/mine/style`), barra de sinergia
- Grid 3 colunas (5 titulares como `<PlayerCard>`)
- Secao "Substitutos": cards com opacidade reduzida (`opacity-60`) e borda tracejada (`border-dashed`)
- Click em qualquer card abre `<PlayerDrawer>` com atributos detalhados
- Botao "Ir ao Mercado" em slot vazio (quando elenco < 10)
- Botao "DEFINIR ESCALACAO" para reordenar titulares/subs (`PATCH /teams/mine/lineup`)

**Mutacoes:**
- `PATCH /teams/mine/style` — atualiza estilo (invalidate `my-team`)
- `PATCH /teams/mine/lineup` — define escalacao (invalidate `my-team`)

### 5.5 — `/league` — Liga

**Layout:** Header da liga + tabela de classificacao + calendario.

**Dados:** `useLeagueTable(leagueId)`, `GET /leagues/:id/calendar`

**Elementos:**
- Header: nome da liga, split atual, fase (regular/playoffs), rodadas restantes
- Badges de classificacao: `WORLDS` (gold), `PLAYOFFS` (blue)
- Tabela com colunas: Pos (colorida: gold 1, prata 2, bronze 3), Time, V, D, Pts, ultimos 5 (pills W/L), badge
- Linha do time do usuario: `bg-[rgba(79,142,255,0.08)]` com borda esquerda azul
- Secao "Calendario": rodadas com status (jogado/agendado/hoje)
- Click em partida jogada → navega para `/match/:id`

### 5.6 — `/match/:id` — Partida

**Layout:** Header com placar grande + grid 2 colunas abaixo.

**Dados:** Match data do backend (scores, highlights, teams)

**Elementos:**
- Header: placar em `Exo 2` 900 (ex: `1 : 0`)
  - Time vencedor com cor normal, perdedor com `opacity-40`
  - Badge "VITORIA" (teal) ou "DERROTA" (red) se envolve time do user
  - `<TeamShield>` de cada lado
- Grid 2 colunas:
  - **Esquerda:** 3-5 HighlightCards com fase (early/mid/late/negative) color-coded e texto narrativo
  - **Direita:** Panel com barra de forca comparada, probabilidade pre-jogo, sinergia dos times, XP ganho
- Highlight colors: early=teal, mid=blue, late=orange, negative=red

### 5.7 — `/market` — Mercado

**Layout:** Filtros no topo + lista de jogadores.

**Dados:** `useMarketPlayers(filters)`

**Elementos:**
- Filtros de posicao em pills horizontais: Todos / TOP / JG / MID / ADC / SUP / Free Agents
- Barra lateral (ou inline) de filtros: range de OVR, preco maximo
- Lista de jogadores: cada item com:
  - OVR colorido (gold se >= 85, blue se >= 75, cinza abaixo)
  - Nome, posicao, atributos EG/MG/LG resumidos
  - Preco em gold
  - Botao "CONTRATAR" (free agent, sem custo) ou "OFERECER" (time IA, custo = marketValue)
  - Botao desabilitado com `cursor-not-allowed` se budget insuficiente
- Paginacao no rodape
- Panel do time do user no topo: budget atual, vagas disponiveis

**Mutacoes:**
- `POST /market/buy` → invalidate `my-team`, `market-players`
- `POST /market/sell` → invalidate `my-team`, `market-players`
- `POST /market/release` → invalidate `my-team`, `market-players`

### 5.8 — `/tournament/:id` — Torneio

**Layout:** Header do torneio + bracket visual horizontal.

**Dados:** `useTournament(id)`, `useTournamentBracket(id)`

**Elementos:**
- Header: nome (First Stand / MSI / Worlds), fase atual, badge "AO VIVO" se em andamento
- Stats do time do user: status (classificado/eliminado), proxima partida ou resultado final
- Bracket horizontal: Quartas -> Semis -> Final
  - Cada confronto: card com dois times, scores se finalizado, borda azul se em andamento
  - Time do user: nome em azul com tag "[CBLOL]"
  - Conectores entre fases: linhas horizontais SVG finas
- Se torneio tem fase de grupos: tabela de grupos acima do bracket

### 5.9 — `/season-end` — Fim de Temporada

**Layout:** Tela de encerramento com tom celebrativo.

**Dados:** `GET /season/summary`

**Elementos:**
- Fundo com glow central em orange
- Trofeu ou icone centralizado (SVG ou emoji grande)
- Ranking final da liga em tabela compacta
- Secao "Conquistas": badges desbloqueados, posicao final
- Card destaque: "Voce classificou para o Worlds!" (se aplicavel) ou resultado final
- Prestigio ganho: XP e nivel
- `<GoldButton>` grande: "ESCOLHER NOVA LIGA" → redireciona para `/onboarding`

---

## Tarefa 6 — Navegacao entre telas

### Links de navegacao (sidebar ou topbar)

Adicionar nav links nas rotas protegidas. Opcoes:

**Opcao implementada: Nav pills no Topbar**

Links inline no topbar apos o logo:
- Dashboard (`/`)
- Elenco (`/team`)
- Liga (`/league`)
- Mercado (`/market`)

Torneiros e partidas sao acessados via links contextuais (Dashboard, Liga, etc.).

---

## Tarefa 7 — State Management completo

### 7.1 — Zustand stores

- **auth.store.ts** — accessToken, user, isAuthenticated, login(), logout(), setAccessToken()
- **ui.store.ts** — activeModal, openModal(), closeModal()

### 7.2 — React Query patterns

| Hook | Endpoint | staleTime | Notas |
|------|----------|-----------|-------|
| `useMyTeam()` | `GET /teams/mine` | 30s | refetch on focus |
| `useLeagueTable(id)` | `GET /leagues/:id/table` | 60s | — |
| `useMatchResult(id)` | `GET /splits/:id/matches` | Infinity | imutavel |
| `useTournament(id)` | `GET /tournaments/:id` | 30s | — |
| `useTournamentBracket(id)` | `GET /tournaments/:id/bracket` | 30s | — |
| `useSeason()` | `GET /season/current` | 60s | — |
| `useMarketPlayers(filters)` | `GET /market/players` | 30s | filters como queryKey |
| `useTransferHistory()` | `GET /market/history` | 30s | — |

### 7.3 — Invalidacao apos mutacoes

```ts
// Apos compra/venda/release no mercado:
queryClient.invalidateQueries({ queryKey: ['my-team'] });
queryClient.invalidateQueries({ queryKey: ['market-players'] });

// Apos mudar estilo ou lineup:
queryClient.invalidateQueries({ queryKey: ['my-team'] });

// Apos advance-day:
queryClient.invalidateQueries({ queryKey: ['season-current'] });
queryClient.invalidateQueries({ queryKey: ['league-table'] });
queryClient.invalidateQueries({ queryKey: ['my-team'] });

// Apos choose-league:
queryClient.invalidateQueries(); // invalida tudo — nova temporada
```

---

## Decisoes Tecnicas

- **Proxy Vite em dev:** `/api` proxied para `http://localhost:3000` — elimina CORS em desenvolvimento e simplifica o client HTTP (nao precisa de `baseURL` absoluta).
- **Axios com interceptors:** Refresh automatico do access token em 401 sem que as paginas precisem lidar com isso. Se o refresh falhar, faz logout e redireciona para `/login`.
- **Zustand persist para auth:** O token e user ficam no localStorage via `persist` middleware, mantendo sessao entre reloads do browser.
- **React Query para server state:** Separa estado do servidor (cache, refetch, stale) do estado local (UI). Cada hook encapsula endpoint + staleTime + queryKey.
- **TailwindCSS v4 com @tailwindcss/vite:** Integracao nativa sem PostCSS config separado. Tema customizado via `tailwind.config.ts`.
- **Fontes via Google Fonts:** Exo 2, Rajdhani, JetBrains Mono carregadas via CSS `@import` no `globals.css` para simplicidade.
- **PlayerCard como componente central:** O card colecionavel e o elemento visual mais importante — aparece na Dashboard, Team e Market. Gradiente por posicao da identidade visual unica.
- **Placeholders para Fase 9:** MissionRow e StreakDay existem visualmente na Dashboard mas mostram "em breve" ate a API de Daily Login e Missions ser implementada.
- **Navegacao contextual para torneios/partidas:** Em vez de nav links dedicados, torneios e partidas sao acessados via links na Dashboard, Liga e Season Tracker. Isso evita menu poluido e guia o usuario pelo fluxo natural do jogo.
- **Mobile-first responsivo:** O grid da Dashboard colapsa para 1 coluna em telas pequenas. PlayerCards no Roster Strip usam scroll horizontal em mobile.
- **Sem SSR:** SPA pura com Vite — nao ha necessidade de SSR para um jogo browser-based. Build estatico servido por qualquer CDN/static server.

---

## Ordem de Implementacao

1. **Setup tecnico** — vite.config.ts, tailwind.config.ts, globals.css, index.html, dependencias
2. **Infraestrutura** — lib/api.ts, lib/query-client.ts, lib/utils.ts, stores (auth + ui)
3. **Componentes UI base** — PrimaryButton, GoldButton, Panel, CoinsDisplay, LoadingSpinner
4. **Componentes de jogo** — PlayerCard, TeamShield, SplitProgress, EventList, WinProbBar, PlayerDrawer
5. **Entry point + Router** — main.tsx, App.tsx, ProtectedRoute.tsx
6. **React Query hooks** — todos os hooks de dados
7. **Paginas publicas** — Login, Register
8. **Onboarding** — Escolha de liga
9. **Dashboard** — Tela principal com grid completo
10. **Team** — Elenco com PlayerCards + drawer
11. **League** — Tabela + calendario
12. **Match** — Resultado com highlights
13. **Market** — Listagem + filtros + compra/venda/dispensa
14. **Tournament** — Bracket visual
15. **Season End** — Tela de encerramento
16. **Topbar final** — Nav links, ajustes de responsividade
17. **Placeholders** — MissionRow, StreakDay na Dashboard (preparacao Fase 9)
