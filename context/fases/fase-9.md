# Fase 9 — Daily Login + Missions (Loops de Retencao)

**Status:** Pendente
**Objetivo:** Login diario com streak de 7 dias e 3 missoes diarias funcionando.
**Criterio de conclusao:** Login diario com streak de 7 dias e 3 missoes diarias (facil, media, dificil) funcionais via API e frontend. Testes automatizados passam.

---

## Estrutura de Arquivos

```
apps/api/
├── prisma/
│   └── schema.prisma                          # ATUALIZAR: campos extras em Mission, UserMission, DailyLogin
├── src/
│   ├── modules/
│   │   └── daily/
│   │       ├── daily.routes.ts                # NOVO: rotas GET/POST /api/daily/*
│   │       ├── daily.service.ts               # NOVO: logica de login streak + missoes
│   │       └── daily.schemas.ts               # NOVO: schemas Zod
│   ├── shared/
│   │   └── mission-progress.ts                # NOVO: helper para checar progresso de missoes
│   ├── jobs/
│   │   ├── advance-day.job.ts                 # ATUALIZAR: atribuir missoes diarias + reset meia-noite
│   │   └── simulate-round.job.ts              # ATUALIZAR: chamar checkMissionProgress apos simulacao
│   ├── app.ts                                 # ATUALIZAR: registrar dailyRoutes
│   └── __tests__/
│       ├── daily-login.test.ts                # NOVO
│       ├── daily-missions.test.ts             # NOVO
│       └── daily-flow.test.ts                 # NOVO: fluxo completo
apps/web/src/
├── hooks/
│   ├── use-daily-login.ts                     # NOVO: React Query — GET /api/daily/login
│   └── use-missions.ts                        # NOVO: React Query — GET /api/daily/missions
├── components/
│   ├── MissionRow.tsx                         # ATUALIZAR: substituir placeholder por componente funcional
│   └── StreakDay.tsx                          # ATUALIZAR: substituir placeholder por componente funcional
└── pages/
    └── Dashboard.tsx                          # ATUALIZAR: integrar hooks reais
```

---

## Pre-requisitos (ja implementados)

- **Prisma Models:** `DailyLogin` (userId, streak, lastLogin), `Mission` (key, difficulty, coinsReward), `UserMission` (userId, missionId, status, assignedAt)
- **User model:** relacoes `dailyLogins` e `missions` (UserMission[])
- **Team model:** `coins` para creditar recompensas
- **Auth Middleware:** `authenticate` — todas as rotas protegidas com JWT
- **Modulo Market:** `buyPlayer`, `sellPlayer` — pontos de integracao para missoes
- **Jobs:** `simulate-round`, `advance-day` — pontos de integracao para missoes
- **Frontend placeholders:** `MissionRow.tsx` e `StreakDay.tsx` ja existem como "em breve"

---

## Tarefa 1 — Migration Prisma (adicionar campos)

Os models `DailyLogin`, `Mission` e `UserMission` ja existem, mas precisam de campos extras para suportar a logica completa.

### 1.1 — Alteracoes no schema

```prisma
// ─── DailyLogin ─────────────────────────────────────────────────────
model DailyLogin {
  id            String    @id @default(uuid())
  userId        String    @unique            // ALTERAR: @unique (1 registro por user)
  streak        Int       @default(1)
  lastLogin     DateTime  @default(now())
  lastClaimedAt DateTime?                    // NOVO: null = nao resgatou hoje

  user User @relation(fields: [userId], references: [id])
}

// ─── Mission ────────────────────────────────────────────────────────
model Mission {
  id          String @id @default(uuid())
  key         String @unique
  title       String                         // NOVO: "Venca 1 partida"
  description String                         // NOVO: "Venca uma partida nesta rodada"
  difficulty  String                         // easy | medium | hard
  trigger     String                         // NOVO: win_match | play_match | buy_player | sell_player | change_style | login
  targetValue Int    @default(1)             // NOVO: quantas vezes para completar
  coinsReward Int

  userMissions UserMission[]
}

// ─── UserMission ────────────────────────────────────────────────────
model UserMission {
  id              String   @id @default(uuid())
  userId          String
  missionId       String
  status          String   @default("active") // active | completed | claimed
  progressCurrent Int      @default(0)        // NOVO: progresso atual
  assignedAt      DateTime @default(now())

  user    User    @relation(fields: [userId], references: [id])
  mission Mission @relation(fields: [missionId], references: [id])

  @@index([userId])
  @@index([missionId])
}
```

### 1.2 — Gerar migration

```bash
cd apps/api && npx prisma migrate dev --name add-daily-mission-fields
```

---

## Tarefa 2 — Seed de Missoes (`apps/api/prisma/seed.ts`)

Adicionar ao seed a populacao da tabela `Mission` com o pool completo de missoes.

```ts
// ─── Pool de Missoes ────────────────────────────────────────────────
const missions = [
  // === Faceis (80 coins) ===
  {
    key: 'play_1_match',
    title: 'Dia de jogo',
    description: 'Tenha uma partida simulada hoje',
    difficulty: 'easy',
    trigger: 'play_match',
    targetValue: 1,
    coinsReward: 80,
  },
  {
    key: 'login_today',
    title: 'Presente!',
    description: 'Faca login no jogo hoje',
    difficulty: 'easy',
    trigger: 'login',
    targetValue: 1,
    coinsReward: 80,
  },
  {
    key: 'view_roster',
    title: 'Revista no elenco',
    description: 'Visualize a pagina do seu elenco',
    difficulty: 'easy',
    trigger: 'view_roster',
    targetValue: 1,
    coinsReward: 80,
  },
  {
    key: 'view_league',
    title: 'De olho na tabela',
    description: 'Consulte a tabela de classificacao',
    difficulty: 'easy',
    trigger: 'view_league',
    targetValue: 1,
    coinsReward: 80,
  },

  // === Medias (200 coins) ===
  {
    key: 'win_1_match',
    title: 'Vitoria!',
    description: 'Venca uma partida',
    difficulty: 'medium',
    trigger: 'win_match',
    targetValue: 1,
    coinsReward: 200,
  },
  {
    key: 'win_2_matches',
    title: 'Embalado',
    description: 'Venca 2 partidas',
    difficulty: 'medium',
    trigger: 'win_match',
    targetValue: 2,
    coinsReward: 200,
  },
  {
    key: 'buy_1_player',
    title: 'Reforco chegando',
    description: 'Contrate um jogador no mercado',
    difficulty: 'medium',
    trigger: 'buy_player',
    targetValue: 1,
    coinsReward: 200,
  },
  {
    key: 'change_game_style',
    title: 'Mudanca tatica',
    description: 'Altere o estilo de jogo do seu time',
    difficulty: 'medium',
    trigger: 'change_style',
    targetValue: 1,
    coinsReward: 200,
  },

  // === Dificeis (400 coins) ===
  {
    key: 'win_3_matches',
    title: 'Hat-trick',
    description: 'Acumule 3 vitorias',
    difficulty: 'hard',
    trigger: 'win_match',
    targetValue: 3,
    coinsReward: 400,
  },
  {
    key: 'buy_player_75',
    title: 'Craque no elenco',
    description: 'Contrate um jogador com OVR 75 ou mais',
    difficulty: 'hard',
    trigger: 'buy_player_75',
    targetValue: 1,
    coinsReward: 400,
  },
  {
    key: 'sell_1_player',
    title: 'Negociador',
    description: 'Venda um jogador no mercado',
    difficulty: 'hard',
    trigger: 'sell_player',
    targetValue: 1,
    coinsReward: 400,
  },
  {
    key: 'play_3_matches',
    title: 'Maratona',
    description: 'Tenha 3 partidas simuladas',
    difficulty: 'hard',
    trigger: 'play_match',
    targetValue: 3,
    coinsReward: 400,
  },
];

// No seed, apos limpar as tabelas:
for (const m of missions) {
  await prisma.mission.upsert({
    where: { key: m.key },
    update: m,
    create: m,
  });
}
```

---

## Tarefa 3 — Schemas Zod (`apps/api/src/modules/daily/daily.schemas.ts`)

```ts
import { z } from 'zod';

// --- Resposta do login diario ---
export const dailyLoginResponseSchema = z.object({
  streak: z.number(),
  lastLogin: z.string().datetime().nullable(),
  todayReward: z.object({
    day: z.number().min(1).max(7),
    coins: z.number(),
    bonus: z.string().nullable(), // descricao de bonus extra (ex: "Scout Pack")
  }),
  claimed: z.boolean(),
});

export type DailyLoginResponse = z.infer<typeof dailyLoginResponseSchema>;

// --- Claim de missao ---
export const claimMissionParamsSchema = z.object({
  id: z.string().uuid(),
});

export type ClaimMissionParams = z.infer<typeof claimMissionParamsSchema>;
```

---

## Tarefa 4 — Daily Service (`apps/api/src/modules/daily/daily.service.ts`)

### 4.1 — Constantes de recompensa do streak

```ts
import prisma from '../../shared/prisma.js';
import { NotFoundError, BadRequestError } from '../../shared/errors.js';

// Recompensas por dia de streak (GDD secao 8.3)
// Nota: Scout Pack e Bootcamp Express sao simplificados para coins extras no MVP
// RP entra na v1.1
const STREAK_REWARDS = [
  { day: 1, coins: 100, bonus: null },
  { day: 2, coins: 200, bonus: null },
  { day: 3, coins: 300, bonus: 'Scout Pack (revela 1 atributo oculto)' },
  { day: 4, coins: 400, bonus: null },
  { day: 5, coins: 500, bonus: null },
  { day: 6, coins: 600, bonus: 'Bootcamp Express (1 dia)' },
  { day: 7, coins: 1000, bonus: 'Bonus maximo da semana' },
] as const;
```

### 4.2 — Helper: `isSameDay(d1, d2)` e `isYesterday(d1, d2)`

```ts
function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getUTCFullYear() === d2.getUTCFullYear() &&
    d1.getUTCMonth() === d2.getUTCMonth() &&
    d1.getUTCDate() === d2.getUTCDate()
  );
}

function isYesterday(d1: Date, today: Date): boolean {
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return isSameDay(d1, yesterday);
}
```

### 4.3 — `getDailyLogin(userId): Promise<DailyLoginResponse>`

Retorna o estado atual do streak e se a recompensa de hoje ja foi resgatada. Se for o primeiro acesso do dia, atualiza o streak automaticamente.

```ts
export async function getDailyLogin(userId: string) {
  const now = new Date();

  let login = await prisma.dailyLogin.findUnique({
    where: { userId },
  });

  if (!login) {
    // Primeiro login do usuario — criar registro
    login = await prisma.dailyLogin.create({
      data: { userId, streak: 1, lastLogin: now, lastClaimedAt: null },
    });
  } else if (!isSameDay(login.lastLogin, now)) {
    // Novo dia — atualizar streak
    const newStreak = isYesterday(login.lastLogin, now)
      ? Math.min(login.streak + 1, 7) // continua streak (cap 7)
      : 1; // perdeu um dia — reset

    login = await prisma.dailyLogin.update({
      where: { userId },
      data: {
        streak: newStreak,
        lastLogin: now,
        lastClaimedAt: null, // novo dia = nao resgatou ainda
      },
    });
  }
  // Se ja acessou hoje, nao muda nada

  const reward = STREAK_REWARDS[login.streak - 1];
  const claimed = login.lastClaimedAt !== null && isSameDay(login.lastClaimedAt, now);

  return {
    streak: login.streak,
    lastLogin: login.lastLogin.toISOString(),
    todayReward: {
      day: login.streak,
      coins: reward.coins,
      bonus: reward.bonus,
    },
    claimed,
    // Array com status de cada dia (para o componente StreakDay)
    streakDays: STREAK_REWARDS.map((r, i) => ({
      day: i + 1,
      coins: r.coins,
      bonus: r.bonus,
      done: i + 1 < login!.streak,
      today: i + 1 === login!.streak,
    })),
  };
}
```

### 4.4 — `claimDailyLogin(userId): Promise<{ coins, streak }>`

Reivindica a recompensa do dia. So pode ser chamado uma vez por dia.

```ts
export async function claimDailyLogin(userId: string) {
  const now = new Date();

  const login = await prisma.dailyLogin.findUnique({
    where: { userId },
  });
  if (!login) throw new NotFoundError('No login record found. Call GET /daily/login first.');

  // Verificar se ja acessou hoje (lastLogin precisa ser hoje)
  if (!isSameDay(login.lastLogin, now)) {
    throw new BadRequestError('Login not registered for today. Call GET /daily/login first.');
  }

  // Verificar se ja resgatou hoje
  if (login.lastClaimedAt && isSameDay(login.lastClaimedAt, now)) {
    throw new BadRequestError('Reward already claimed today');
  }

  const reward = STREAK_REWARDS[login.streak - 1];

  // Creditar coins ao time do user
  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
  });

  await prisma.$transaction(async (tx) => {
    // Marcar como resgatado
    await tx.dailyLogin.update({
      where: { userId },
      data: { lastClaimedAt: now },
    });

    // Creditar coins
    if (team) {
      await tx.team.update({
        where: { id: team.id },
        data: { coins: { increment: reward.coins } },
      });
    }
  });

  // Se streak chegou a 7, reseta para 0 no proximo dia (o getDailyLogin ja cuida disso)

  return {
    coins: reward.coins,
    bonus: reward.bonus,
    streak: login.streak,
    message: `Recompensa de ${reward.coins} coins resgatada! Dia ${login.streak}/7`,
  };
}
```

### 4.5 — `getDailyMissions(userId): Promise<UserMission[]>`

Retorna as 3 missoes do dia para o usuario. Se nao foram atribuidas hoje, atribui novas.

```ts
export async function getDailyMissions(userId: string) {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  // Buscar missoes atribuidas hoje
  let userMissions = await prisma.userMission.findMany({
    where: {
      userId,
      assignedAt: { gte: todayStart },
    },
    include: { mission: true },
    orderBy: { mission: { difficulty: 'asc' } }, // easy > medium > hard
  });

  // Se nao tem missoes hoje, atribuir novas
  if (userMissions.length === 0) {
    userMissions = await assignDailyMissions(userId);
  }

  return userMissions.map((um) => ({
    id: um.id,
    missionId: um.missionId,
    key: um.mission.key,
    title: um.mission.title,
    description: um.mission.description,
    difficulty: um.mission.difficulty,
    coinsReward: um.mission.coinsReward,
    status: um.status,
    progressCurrent: um.progressCurrent,
    progressTarget: um.mission.targetValue,
    assignedAt: um.assignedAt.toISOString(),
  }));
}
```

### 4.6 — `assignDailyMissions(userId): Promise<UserMission[]>`

Sorteia 1 missao facil, 1 media e 1 dificil do pool.

```ts
async function assignDailyMissions(userId: string) {
  // Buscar todas as missoes do pool
  const allMissions = await prisma.mission.findMany();

  const easy = allMissions.filter((m) => m.difficulty === 'easy');
  const medium = allMissions.filter((m) => m.difficulty === 'medium');
  const hard = allMissions.filter((m) => m.difficulty === 'hard');

  // Sortear 1 de cada dificuldade
  const picked = [
    easy[Math.floor(Math.random() * easy.length)],
    medium[Math.floor(Math.random() * medium.length)],
    hard[Math.floor(Math.random() * hard.length)],
  ].filter(Boolean); // safety

  // Criar UserMission para cada
  const created = await prisma.$transaction(
    picked.map((mission) =>
      prisma.userMission.create({
        data: {
          userId,
          missionId: mission.id,
          status: 'active',
          progressCurrent: 0,
        },
        include: { mission: true },
      }),
    ),
  );

  return created;
}
```

### 4.7 — `claimMission(userId, userMissionId): Promise<{ coins }>`

Reivindica a recompensa de uma missao completada.

```ts
export async function claimMission(userId: string, userMissionId: string) {
  const userMission = await prisma.userMission.findUnique({
    where: { id: userMissionId },
    include: { mission: true },
  });

  if (!userMission) throw new NotFoundError('Mission not found');
  if (userMission.userId !== userId) throw new BadRequestError('Mission does not belong to you');
  if (userMission.status === 'claimed') throw new BadRequestError('Mission already claimed');
  if (userMission.status !== 'completed') {
    throw new BadRequestError('Mission not completed yet');
  }

  // Creditar coins ao time
  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
  });

  await prisma.$transaction(async (tx) => {
    await tx.userMission.update({
      where: { id: userMissionId },
      data: { status: 'claimed' },
    });

    if (team) {
      await tx.team.update({
        where: { id: team.id },
        data: { coins: { increment: userMission.mission.coinsReward } },
      });
    }
  });

  return {
    coins: userMission.mission.coinsReward,
    missionTitle: userMission.mission.title,
    message: `${userMission.mission.coinsReward} coins resgatados!`,
  };
}
```

---

## Tarefa 5 — Mission Progress Helper (`apps/api/src/shared/mission-progress.ts`)

Funcao centralizada para atualizar progresso de missoes apos acoes relevantes. Chamada de dentro dos services e jobs existentes.

```ts
import prisma from './prisma.js';

export type MissionTrigger =
  | 'win_match'
  | 'play_match'
  | 'buy_player'
  | 'buy_player_75'
  | 'sell_player'
  | 'change_style'
  | 'view_roster'
  | 'view_league'
  | 'login';

/**
 * Incrementa o progresso de missoes ativas do usuario que correspondem ao trigger.
 * Se atingir o targetValue, marca como 'completed'.
 *
 * @param userId - ID do usuario
 * @param trigger - tipo de acao que ocorreu
 * @param increment - quantas unidades incrementar (default 1)
 */
export async function checkMissionProgress(
  userId: string,
  trigger: MissionTrigger,
  increment: number = 1,
) {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  // Buscar missoes ativas de hoje que correspondem ao trigger
  const activeMissions = await prisma.userMission.findMany({
    where: {
      userId,
      status: 'active',
      assignedAt: { gte: todayStart },
      mission: { trigger },
    },
    include: { mission: true },
  });

  for (const um of activeMissions) {
    const newProgress = Math.min(um.progressCurrent + increment, um.mission.targetValue);
    const newStatus = newProgress >= um.mission.targetValue ? 'completed' : 'active';

    await prisma.userMission.update({
      where: { id: um.id },
      data: {
        progressCurrent: newProgress,
        status: newStatus,
      },
    });
  }
}
```

---

## Tarefa 6 — Integrar checkMissionProgress nos modulos existentes

### 6.1 — No `simulate-round.job.ts`

Apos cada partida simulada, atualizar missoes do usuario.

```ts
import { checkMissionProgress } from '../../shared/mission-progress.js';

// Dentro do loop de cada partida simulada:
// Apos persistir o resultado da partida:

// Para todos os users com time envolvido na partida:
if (userTeamId) {
  // Trigger: partida jogada
  await checkMissionProgress(userId, 'play_match');

  // Trigger: vitoria (se o time do user venceu)
  if (matchResult.winnerId === userTeamId) {
    await checkMissionProgress(userId, 'win_match');
  }
}
```

### 6.2 — No `market.service.ts`

Apos compra e venda de jogador:

```ts
import { checkMissionProgress } from '../../shared/mission-progress.js';

// No final de buyPlayer(), apos a transacao:
await checkMissionProgress(userId, 'buy_player');

// Se o jogador comprado tem OVR >= 75:
const playerOverall = overall(player);
if (playerOverall >= 75) {
  await checkMissionProgress(userId, 'buy_player_75');
}

// No final de sellPlayer(), apos a transacao:
await checkMissionProgress(userId, 'sell_player');
```

### 6.3 — No `team.service.ts`

Apos mudanca de estilo de jogo:

```ts
import { checkMissionProgress } from '../../shared/mission-progress.js';

// No final de updateGameStyle():
await checkMissionProgress(userId, 'change_style');
```

### 6.4 — No `team.routes.ts` e `league.routes.ts`

Para missoes de visualizacao (view_roster, view_league), disparar na rota GET:

```ts
// Em GET /api/teams/mine:
await checkMissionProgress(userId, 'view_roster');

// Em GET /api/leagues/:id/table:
const { userId } = request.user as { userId: string };
await checkMissionProgress(userId, 'view_league');
```

### 6.5 — No `daily.service.ts` (getDailyLogin)

Apos registrar o login:

```ts
import { checkMissionProgress } from '../../shared/mission-progress.js';

// Dentro de getDailyLogin(), apos criar ou atualizar o registro:
await checkMissionProgress(userId, 'login');
```

---

## Tarefa 7 — Daily Routes (`apps/api/src/modules/daily/daily.routes.ts`)

| Metodo | Rota | Auth | Descricao |
|--------|------|------|-----------|
| GET | `/api/daily/login` | Sim | Retorna streak atual, recompensa do dia, status claimed |
| POST | `/api/daily/login/claim` | Sim | Reivindica recompensa do login diario |
| GET | `/api/daily/missions` | Sim | Lista as 3 missoes do dia com progresso |
| POST | `/api/daily/missions/:id/claim` | Sim | Reivindica recompensa de missao concluida |

```ts
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { claimMissionParamsSchema } from './daily.schemas.js';
import * as dailyService from './daily.service.js';

export async function dailyRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  // Estado do login diario (streak + recompensa)
  app.get('/login', async (request) => {
    const { userId } = request.user as { userId: string };
    return dailyService.getDailyLogin(userId);
  });

  // Resgatar recompensa do login diario
  app.post('/login/claim', async (request, reply) => {
    const { userId } = request.user as { userId: string };
    const result = await dailyService.claimDailyLogin(userId);
    return reply.status(200).send(result);
  });

  // Listar missoes diarias
  app.get('/missions', async (request) => {
    const { userId } = request.user as { userId: string };
    return dailyService.getDailyMissions(userId);
  });

  // Resgatar recompensa de missao concluida
  app.post('/missions/:id/claim', async (request, reply) => {
    const { userId } = request.user as { userId: string };
    const { id } = claimMissionParamsSchema.parse(request.params);
    const result = await dailyService.claimMission(userId, id);
    return reply.status(200).send(result);
  });
}
```

---

## Tarefa 8 — Registrar no Server Bootstrap

### 8.1 — Atualizar `app.ts`

```ts
import { dailyRoutes } from './modules/daily/daily.routes.js';

// Na funcao buildApp():
app.register(dailyRoutes, { prefix: '/api/daily' });
```

---

## Tarefa 9 — Frontend: Hooks

### 9.1 — `use-daily-login.ts`

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useDailyLogin() {
  return useQuery({
    queryKey: ['daily-login'],
    queryFn: () => api.get('/daily/login').then((r) => r.data),
    staleTime: 60 * 1000, // 60s
    refetchOnWindowFocus: true,
  });
}

export function useClaimDailyLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/daily/login/claim').then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-login'] });
      queryClient.invalidateQueries({ queryKey: ['my-team'] }); // coins mudaram
    },
  });
}
```

### 9.2 — `use-missions.ts`

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useDailyMissions() {
  return useQuery({
    queryKey: ['daily-missions'],
    queryFn: () => api.get('/daily/missions').then((r) => r.data),
    staleTime: 5 * 60 * 1000, // 5min
    refetchOnWindowFocus: true,
  });
}

export function useClaimMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (missionId: string) =>
      api.post(`/daily/missions/${missionId}/claim`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-missions'] });
      queryClient.invalidateQueries({ queryKey: ['my-team'] }); // coins mudaram
    },
  });
}
```

---

## Tarefa 10 — Frontend: Atualizar componentes placeholder

### 10.1 — `StreakDay.tsx`

Substituir placeholder estatico pelo componente funcional com dados reais:

```tsx
interface StreakDayProps {
  streakDays: Array<{
    day: number;
    coins: number;
    bonus: string | null;
    done: boolean;
    today: boolean;
  }>;
  claimed: boolean;
  onClaim: () => void;
}

export function StreakDay({ streakDays, claimed, onClaim }: StreakDayProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1.5">
        {streakDays.map((d) => (
          <div
            key={d.day}
            className={cn(
              'flex flex-col items-center justify-center rounded-btn p-2 border transition-all',
              d.done && 'bg-teal/10 border-teal/30',
              d.today && !claimed && 'bg-gold/10 border-gold/50 shadow-[0_0_12px_rgba(255,209,102,.2)]',
              d.today && claimed && 'bg-teal/10 border-teal/30',
              !d.done && !d.today && 'bg-bg2 border-line',
            )}
          >
            <span className="font-display text-xs font-bold">D{d.day}</span>
            <span className="font-mono text-[10px] text-gold">{d.coins}</span>
          </div>
        ))}
      </div>
      {/* Botao de resgatar — so aparece se hoje nao foi resgatado */}
      {streakDays.some((d) => d.today) && !claimed && (
        <button onClick={onClaim} className="gold-button w-full text-sm py-2">
          RESGATAR
        </button>
      )}
    </div>
  );
}
```

### 10.2 — `MissionRow.tsx`

Substituir placeholder pelo componente funcional:

```tsx
interface MissionRowProps {
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  progressCurrent: number;
  progressTarget: number;
  coinsReward: number;
  status: 'active' | 'completed' | 'claimed';
  onClaim: () => void;
}

const DIFFICULTY_COLORS = {
  easy: 'text-green bg-green/10',
  medium: 'text-gold bg-gold/10',
  hard: 'text-red bg-red/10',
};

export function MissionRow({
  title,
  difficulty,
  progressCurrent,
  progressTarget,
  coinsReward,
  status,
  onClaim,
}: MissionRowProps) {
  const progress = Math.min((progressCurrent / progressTarget) * 100, 100);

  return (
    <div className="flex items-center gap-3 px-3 py-3 bg-bg1 border border-line rounded-btn">
      {/* Badge de dificuldade */}
      <span className={cn('text-[10px] font-body font-bold px-2 py-0.5 rounded-pill uppercase', DIFFICULTY_COLORS[difficulty])}>
        {difficulty}
      </span>

      {/* Titulo + barra de progresso */}
      <div className="flex-1 min-w-0">
        <p className="font-body text-sm font-semibold truncate">{title}</p>
        <div className="h-1.5 bg-bg3 rounded-full mt-1 overflow-hidden">
          <div
            className="h-full bg-blue rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Progresso numerico */}
      <span className="font-mono text-xs text-white/60">
        {progressCurrent}/{progressTarget}
      </span>

      {/* Recompensa ou botao */}
      {status === 'completed' ? (
        <button onClick={onClaim} className="gold-button text-xs px-3 py-1">
          RESGATAR
        </button>
      ) : status === 'claimed' ? (
        <span className="font-mono text-xs text-teal">OK</span>
      ) : (
        <span className="font-mono text-xs text-gold">{coinsReward}</span>
      )}
    </div>
  );
}
```

### 10.3 — `Dashboard.tsx`

Integrar os hooks reais nos panels de Missoes e Streak:

```tsx
import { useDailyLogin, useClaimDailyLogin } from '../hooks/use-daily-login';
import { useDailyMissions, useClaimMission } from '../hooks/use-missions';

// Dentro do componente Dashboard:
const { data: loginData } = useDailyLogin();
const { data: missions } = useDailyMissions();
const claimLogin = useClaimDailyLogin();
const claimMission = useClaimMission();

// No panel de Streak:
<Panel title="Streak Diario">
  {loginData ? (
    <StreakDay
      streakDays={loginData.streakDays}
      claimed={loginData.claimed}
      onClaim={() => claimLogin.mutate()}
    />
  ) : (
    <StreakDay /> {/* placeholder loading */}
  )}
</Panel>

// No panel de Missoes:
<Panel title="Missoes">
  <div className="space-y-2">
    {missions ? (
      missions.map((m) => (
        <MissionRow
          key={m.id}
          title={m.title}
          description={m.description}
          difficulty={m.difficulty}
          progressCurrent={m.progressCurrent}
          progressTarget={m.progressTarget}
          coinsReward={m.coinsReward}
          status={m.status}
          onClaim={() => claimMission.mutate(m.id)}
        />
      ))
    ) : (
      <>
        <MissionRow /> {/* placeholder loading */}
        <MissionRow />
        <MissionRow />
      </>
    )}
  </div>
</Panel>
```

---

## Tarefa 11 — Testes

### 11.1 — Testes do Daily Login (`daily-login.test.ts`)

**getDailyLogin:**
- Primeiro acesso cria registro com streak 1
- Segundo acesso no mesmo dia retorna streak inalterado
- Acesso no dia seguinte incrementa streak (2, 3, ..., 7)
- Streak reseta para 1 se pular um dia
- Streak cap em 7 (nao vai a 8)
- Retorna claimed: false se nao resgatou hoje
- Retorna claimed: true apos resgate

**claimDailyLogin:**
- Resgata recompensa do dia 1 = 100 coins
- Resgata recompensa do dia 7 = 1000 coins
- Coins creditados ao time do user
- Erro 400 se ja resgatou hoje
- Erro 400 se nao fez login hoje (lastLogin de ontem)
- Erro 404 se user nao tem registro de login

### 11.2 — Testes das Missoes (`daily-missions.test.ts`)

**getDailyMissions:**
- Primeira chamada do dia atribui 3 missoes (1 easy, 1 medium, 1 hard)
- Segunda chamada do dia retorna as mesmas missoes
- Missoes atribuidas tem status 'active' e progressCurrent 0
- Missoes retornam com dados completos (title, description, coinsReward, etc)

**assignDailyMissions:**
- Sorteia exatamente 1 easy, 1 medium, 1 hard
- Missoes sao diferentes do dia anterior (probabilisticamente)

**checkMissionProgress:**
- Trigger 'win_match' incrementa progresso de missao 'win_1_match'
- Trigger 'win_match' x2 completa missao 'win_2_matches' (targetValue: 2)
- Trigger 'buy_player' completa missao 'buy_1_player'
- Trigger desconhecido nao afeta nenhuma missao
- Progresso nao ultrapassa targetValue
- Missao muda de 'active' para 'completed' ao atingir target
- Missoes de ontem nao sao afetadas (filtro por assignedAt >= todayStart)
- Missoes ja 'completed' ou 'claimed' nao sao afetadas

**claimMission:**
- Missao completed pode ser claimed — coins creditados
- Erro 400 se missao ainda esta 'active'
- Erro 400 se missao ja foi 'claimed'
- Erro 400 se missao pertence a outro user
- Erro 404 se missao nao existe

### 11.3 — Testes de integracoes de rotas (`daily-routes.test.ts`)

- GET /api/daily/login → 200 com streak e recompensa
- POST /api/daily/login/claim → 200 com coins
- POST /api/daily/login/claim duplicado → 400
- GET /api/daily/missions → 200 com array de 3 missoes
- POST /api/daily/missions/:id/claim com missao completed → 200
- POST /api/daily/missions/:id/claim com missao active → 400
- Todas as rotas sem auth → 401

### 11.4 — Teste de fluxo completo (`daily-flow.test.ts`)

Setup: season ativa, user com time, pool de missoes no banco.

1. GET /daily/login → streak 1, claimed: false
2. POST /daily/login/claim → 100 coins resgatados, coins do time incrementam
3. POST /daily/login/claim novamente → 400 (ja resgatou)
4. GET /daily/missions → 3 missoes (easy/medium/hard), todas active
5. Simular partida do user (vitoria) → checkMissionProgress dispara
6. GET /daily/missions → missao 'win_1_match' agora 'completed' (se foi sorteada)
7. POST /daily/missions/:id/claim → coins creditados
8. GET /daily/missions → missao marcada como 'claimed'
9. Simular troca de dia (manipular dates)
10. GET /daily/login → streak 2, claimed: false (novo dia)
11. GET /daily/missions → 3 missoes novas (as de ontem nao aparecem)
12. Simular dia pulado (2 dias sem login)
13. GET /daily/login → streak 1 (reset)

---

## Decisoes Tecnicas

- **DailyLogin com @unique em userId:** Cada usuario tem exatamente 1 registro. Simplifica queries (findUnique) e evita acumulo de registros. O streak e gerenciado in-place.
- **Streak cap em 7:** Apos o dia 7, o proximo dia volta ao dia 1. Conforme GDD secao 8.3, o ciclo e semanal.
- **Missoes renovam a meia-noite UTC:** Usamos `assignedAt >= todayStart` (UTC) para identificar missoes do dia. Missoes de dias anteriores sao ignoradas (nao deletadas, para historico).
- **checkMissionProgress e fire-and-forget:** A funcao e chamada apos cada acao relevante. Se falhar, nao bloqueia a acao principal (compra, simulacao, etc). Em producao, pode virar um job BullMQ para desacoplar, mas no MVP roda sincrono por simplicidade.
- **Missoes de visualizacao (view_roster, view_league):** Disparadas na rota GET. Sao missoes faceis para garantir que o user interage com a interface. O trigger roda a cada chamada, mas `progressCurrent` nao ultrapassa `targetValue`, entao nao ha duplicacao.
- **RP fora do MVP:** Conforme GDD secao 10.2, o sistema de RP entra na v1.1. As recompensas do dia 3 (Scout Pack), dia 6 (Bootcamp Express) e dia 7 (50 RP) sao registradas como `bonus` string para exibicao futura, mas no MVP creditam apenas coins.
- **Coins no Team, nao no User:** As coins sao creditadas ao `Team.coins` (nao ao User), seguindo o modelo do jogo onde a economia e por time/temporada. Ao fim da temporada, coins resetam com o resto.
- **Nenhuma nova fila BullMQ:** A verificacao de missoes roda inline nos services existentes. Nao justifica uma fila separada no MVP — sao queries leves (1-3 updates por acao).

---

## Variaveis de Ambiente

Nenhuma nova variavel necessaria. O modulo Daily usa apenas Prisma (PostgreSQL) ja configurado.

---

## Ordem de Implementacao

1. Migration Prisma — adicionar campos a DailyLogin, Mission, UserMission
2. Seed de missoes — popular tabela Mission com o pool
3. `modules/daily/daily.schemas.ts` — schemas Zod
4. `shared/mission-progress.ts` — helper de progresso
5. `modules/daily/daily.service.ts` — logica de login streak + missoes
6. `modules/daily/daily.routes.ts` — rotas HTTP
7. `app.ts` — registrar dailyRoutes com prefix `/api/daily`
8. Integrar `checkMissionProgress` nos modulos existentes (market, team, simulate-round)
9. Frontend: hooks `use-daily-login.ts` e `use-missions.ts`
10. Frontend: atualizar `StreakDay.tsx` e `MissionRow.tsx` (substituir placeholders)
11. Frontend: atualizar `Dashboard.tsx` (integrar hooks reais)
12. Testes: daily-login.test.ts
13. Testes: daily-missions.test.ts
14. Testes: daily-flow.test.ts (fluxo completo)
