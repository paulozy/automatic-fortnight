# Fase 6 — Job: end-season + API: choose-league

**Status:** Concluída
**Objetivo:** Temporada encerra corretamente com ranking, prestige XP e o jogador consegue iniciar uma nova temporada.
**Critério de conclusao:** Fluxo completo de encerramento de season + criacaoo de nova season via POST /season/choose-league. Testes automatizados passam.

---

## Estrutura de Arquivos

```
apps/api/src/
├── jobs/
│   ├── queues.ts                          # + endSeasonQueue (ATUALIZAR)
│   ├── workers.ts                         # + endSeason worker (ATUALIZAR)
│   ├── advance-day.job.ts                 # ATUALIZAR: enfileirar end-season no dia 241
│   ├── end-season.job.ts                  # NOVO: processa fim de temporada
│   └── generate-ai-teams.ts              # NOVO: gera times IA para nova season
├── modules/
│   └── season/
│       ├── season.routes.ts               # ATUALIZAR: + POST /choose-league, GET /summary
│       ├── season.service.ts              # ATUALIZAR: + chooseLeague, getSeasonSummary
│       └── season.schemas.ts              # NOVO: schemas Zod
└── app.ts                                 # Sem mudancas (rotas ja registradas)
```

---

## Pre-requisitos (ja implementados)

- **Prisma Models:** User (prestigeLevel, prestigeXp), Season, Region, League, Split, Match, Team, Player, Tournament, TournamentParticipant
- **Jobs:** infraestrutura BullMQ com advance-day (ja marca season como finished no dia 241)
- **Season Module:** GET /api/season/current, POST /api/season/advance-day
- **Seed:** funcao de seed do CBLOL com times e jogadores reais (referencia para geracao de times IA)
- **Shared Types:** SeasonStatus, Position, GameStyle, etc.

---

## Tarefa 1 — end-season Job (`apps/api/src/jobs/end-season.job.ts`)

### 1.1 — Job data

```ts
interface EndSeasonData {
  seasonId: string;
}
```

### 1.2 — Worker end-season

```ts
import type { Job, Processor } from 'bullmq';
import prisma from '../shared/prisma.js';

interface EndSeasonResult {
  seasonId: string;
  year: number;
  events: string[];
}

export const processEndSeason: Processor<EndSeasonData, EndSeasonResult> = async (
  job: Job<EndSeasonData>,
) => {
  const { seasonId } = job.data;
  const events: string[] = [];

  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: {
      leagues: {
        include: {
          splits: true,
          teams: { include: { players: true } },
        },
      },
    },
  });

  if (!season) throw new Error('Season not found');

  // 1. Marcar league como finished
  for (const league of season.leagues) {
    await prisma.league.update({
      where: { id: league.id },
      data: { status: 'finished' },
    });
  }
  events.push('All leagues marked as finished');

  // 2. Marcar splits pendentes como finished
  for (const league of season.leagues) {
    for (const split of league.splits) {
      if (split.status !== 'finished') {
        await prisma.split.update({
          where: { id: split.id },
          data: { status: 'finished' },
        });
      }
    }
  }
  events.push('All splits marked as finished');

  // 3. Calcular standings finais e prestige XP para cada user team
  for (const league of season.leagues) {
    const userTeams = league.teams.filter((t) => !t.isAi && t.userId);

    for (const userTeam of userTeams) {
      if (!userTeam.userId) continue;

      // 3a. Calcular posicao final no ultimo split
      const lastSplit = league.splits
        .filter((s) => s.status === 'finished')
        .sort((a, b) => b.number - a.number)[0];

      let leaguePlacement = 10; // default worst
      if (lastSplit) {
        leaguePlacement = await calculateTeamPlacement(userTeam.id, lastSplit.id, league.id);
      }

      // 3b. Calcular prestige XP ganho
      const prestigeXp = await calculatePrestigeXp(
        userTeam.id,
        leaguePlacement,
        seasonId,
      );

      // 3c. Atualizar User com prestige
      const user = await prisma.user.findUnique({ where: { id: userTeam.userId } });
      if (user) {
        const newXp = user.prestigeXp + prestigeXp;
        const newLevel = calculatePrestigeLevel(newXp);
        await prisma.user.update({
          where: { id: userTeam.userId },
          data: {
            prestigeXp: newXp,
            prestigeLevel: newLevel,
          },
        });
        events.push(
          `User ${user.username}: +${prestigeXp} prestige XP (placement: ${leaguePlacement}), level ${newLevel}`,
        );
      }
    }
  }

  // 4. Garantir season status = finished
  await prisma.season.update({
    where: { id: seasonId },
    data: { status: 'finished' },
  });
  events.push('Season officially closed');

  return { seasonId, year: season.year, events };
};
```

### 1.3 — `calculateTeamPlacement(teamId, splitId, leagueId): Promise<number>`

Calcula a posicao do time na classificacao do split, reutilizando logica similar ao `league.service.ts`:

```ts
async function calculateTeamPlacement(
  teamId: string,
  splitId: string,
  leagueId: string,
): Promise<number> {
  const matches = await prisma.match.findMany({
    where: { splitId, status: 'finished' },
  });

  // Busca todos os times que participaram do split (filtra times internacionais IA)
  const splitTeamIds = new Set(
    matches.flatMap((m) => [m.teamHomeId, m.teamAwayId]),
  );

  const statsMap = new Map<string, { teamId: string; wins: number; losses: number }>();
  for (const id of splitTeamIds) {
    statsMap.set(id, { teamId: id, wins: 0, losses: 0 });
  }

  for (const match of matches) {
    const homeStats = statsMap.get(match.teamHomeId);
    const awayStats = statsMap.get(match.teamAwayId);
    if (!homeStats || !awayStats) continue;

    if ((match.scoreHome ?? 0) > (match.scoreAway ?? 0)) {
      homeStats.wins++;
      awayStats.losses++;
    } else {
      awayStats.wins++;
      homeStats.losses++;
    }
  }

  const sorted = [...statsMap.values()].sort((a, b) => b.wins - a.wins);
  const position = sorted.findIndex((s) => s.teamId === teamId);
  return position >= 0 ? position + 1 : sorted.length;
}
```

### 1.4 — `calculatePrestigeXp(teamId, leaguePlacement, seasonId): Promise<number>`

Calcula prestige XP baseado em posicao na liga e resultados em torneios:

```ts
// Recompensas por posicao na liga (ultimo split)
const LEAGUE_PLACEMENT_XP: Record<number, number> = {
  1: 500,
  2: 350,
  3: 250,
  4: 180,
  5: 130,
  6: 90,
  7: 60,
  8: 40,
  9: 25,
  10: 15,
};

// Recompensas por resultado em torneio
const TOURNAMENT_POSITION_XP: Record<string, Record<number, number>> = {
  'Worlds': { 1: 1000, 2: 500, 3: 300, 4: 300 },
  'MSI': { 1: 600, 2: 300, 3: 150, 4: 150 },
  'First Stand': { 1: 400, 2: 200, 3: 100, 4: 100 },
  'Regional Cup': { 1: 150, 2: 75, 3: 40, 4: 40 },
};

// Bonus por completar a temporada
const SEASON_COMPLETION_XP = 100;

async function calculatePrestigeXp(
  teamId: string,
  leaguePlacement: number,
  seasonId: string,
): Promise<number> {
  let totalXp = 0;

  // 1. XP por posicao na liga
  totalXp += LEAGUE_PLACEMENT_XP[leaguePlacement] ?? 10;

  // 2. XP por resultados em torneios
  const participations = await prisma.tournamentParticipant.findMany({
    where: {
      teamId,
      tournament: { seasonId },
      finalPosition: { not: null },
    },
    include: { tournament: true },
  });

  for (const p of participations) {
    const tournamentName = p.tournament.name.startsWith('Regional Cup')
      ? 'Regional Cup'
      : p.tournament.name;
    const xpTable = TOURNAMENT_POSITION_XP[tournamentName];
    if (xpTable && p.finalPosition !== null) {
      totalXp += xpTable[p.finalPosition] ?? 0;
    }
  }

  // 3. Bonus por completar a temporada
  totalXp += SEASON_COMPLETION_XP;

  return totalXp;
}
```

### 1.5 — `calculatePrestigeLevel(totalXp): number`

Niveis de prestigio com XP cumulativo:

```ts
const PRESTIGE_THRESHOLDS = [
  { level: 1, xp: 0 },
  { level: 2, xp: 500 },
  { level: 3, xp: 1200 },
  { level: 4, xp: 2100 },
  { level: 5, xp: 3300 },
  { level: 6, xp: 4800 },
  { level: 7, xp: 6600 },
  { level: 8, xp: 8800 },
  { level: 9, xp: 11500 },
  { level: 10, xp: 15000 },
];

function calculatePrestigeLevel(totalXp: number): number {
  let level = 1;
  for (const threshold of PRESTIGE_THRESHOLDS) {
    if (totalXp >= threshold.xp) {
      level = threshold.level;
    } else {
      break;
    }
  }
  return level;
}
```

---

## Tarefa 2 — Atualizacao do advance-day (`advance-day.job.ts`)

### 2.1 — Substituir marcacao direta por enfileiramento do end-season job

Alterar o passo 10 (dia 241) para enfileirar o end-season job em vez de apenas marcar o status:

```ts
// ANTES (atual):
if (newDay >= 241) {
  await prisma.season.update({
    where: { id: season.id },
    data: { status: 'finished' },
  });
  events.push('Season finished!');
}

// DEPOIS (novo):
if (newDay >= 241) {
  await endSeasonQueue.add('end-season', { seasonId: season.id });
  events.push('End-season job queued');
}
```

### 2.2 — Import da nova fila

```ts
import { simulateRoundQueue, simulateTournamentQueue, endSeasonQueue } from './queues.js';
```

---

## Tarefa 3 — Geracao de Times IA (`apps/api/src/jobs/generate-ai-teams.ts`)

Funcao reutilizavel para gerar os 9 times IA do CBLOL para uma nova temporada. Extraida e generalizada a partir do `prisma/seed.ts`.

### 3.1 — Pool de times CBLOL

```ts
interface AiTeamTemplate {
  name: string;
  gameStyle: string;
  budget: number;
  playerTemplates: {
    nickname: string;
    nationality: string;
    position: string;
    age: number;
    potential: string;
    // faixas de atributos (min, max) para geracao aleatoria
    techRange: [number, number];
    mentalRange: [number, number];
  }[];
}

// Pool de 10 times CBLOL (9 serao usados como IA, 1 vaga para o user)
const CBLOL_TEAM_POOL: AiTeamTemplate[] = [
  {
    name: 'LOUD',
    gameStyle: 'aggressive',
    budget: 600000,
    playerTemplates: [
      { nickname: 'Robo', nationality: 'BR', position: 'top', age: 23, potential: 'A', techRange: [66, 76], mentalRange: [58, 75] },
      { nickname: 'Croc', nationality: 'KR', position: 'jungle', age: 22, potential: 'S', techRange: [72, 82], mentalRange: [58, 76] },
      { nickname: 'tinowns', nationality: 'BR', position: 'mid', age: 27, potential: 'A', techRange: [70, 80], mentalRange: [63, 82] },
      { nickname: 'Route', nationality: 'KR', position: 'adc', age: 24, potential: 'S', techRange: [68, 84], mentalRange: [56, 74] },
      { nickname: 'Csjn', nationality: 'BR', position: 'support', age: 22, potential: 'A', techRange: [66, 78], mentalRange: [38, 78] },
    ],
  },
  // ... (demais 9 times com a mesma estrutura, baseados nos dados reais do seed)
];
```

### 3.2 — `generateAiTeamsForLeague(leagueId, excludeTeamName?): Promise<Team[]>`

Gera os times IA para a league, excluindo opcionalmente um time (para dar lugar ao time do user):

```ts
async function generateAiTeamsForLeague(
  leagueId: string,
  userTeamName?: string,
): Promise<void> {
  // Filtra pool excluindo o time que o user "substituiu"
  const templates = CBLOL_TEAM_POOL.filter((t) => t.name !== userTeamName);

  // Usa ate 9 times do pool
  const teamsToCreate = templates.slice(0, 9);

  for (const template of teamsToCreate) {
    const team = await prisma.team.create({
      data: {
        leagueId,
        name: template.name,
        isAi: true,
        budget: template.budget,
        gameStyle: template.gameStyle,
        synergy: randomInRange(3, 8),
        monthsTogether: randomInRange(3, 12),
      },
    });

    for (const pt of template.playerTemplates) {
      await prisma.player.create({
        data: {
          teamId: team.id,
          nickname: pt.nickname,
          nationality: pt.nationality,
          position: pt.position,
          age: pt.age,
          potential: pt.potential,
          earlyGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          midGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          lateGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          consistency: randomInRange(pt.techRange[0], pt.techRange[1]),
          adaptation: randomInRange(pt.techRange[0], pt.techRange[1]),
          mentality: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          leadership: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          coachability: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          lanExperience: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          form: 5,
          morale: 7,
          fatigue: 0,
          xp: 0,
          marketValue: randomInRange(100000, 250000),
          isFreeAgent: false,
          isStarter: true,
        },
      });
    }
  }
}

function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
```

### 3.3 — `generateUserTeamPlayers(teamId): Promise<void>`

Gera 5 jogadores iniciais para o time do user (jogadores mais genericos, potencial medio):

```ts
const DEFAULT_USER_PLAYER_TEMPLATES = [
  { position: 'top', nickname: 'TopStar', techRange: [55, 70], mentalRange: [50, 65] },
  { position: 'jungle', nickname: 'JglKing', techRange: [55, 70], mentalRange: [50, 65] },
  { position: 'mid', nickname: 'MidLaner', techRange: [55, 70], mentalRange: [50, 65] },
  { position: 'adc', nickname: 'ADCarry', techRange: [55, 70], mentalRange: [50, 65] },
  { position: 'support', nickname: 'SupHero', techRange: [55, 70], mentalRange: [50, 65] },
];

async function generateUserTeamPlayers(teamId: string): Promise<void> {
  for (const pt of DEFAULT_USER_PLAYER_TEMPLATES) {
    await prisma.player.create({
      data: {
        teamId,
        nickname: pt.nickname,
        nationality: 'BR',
        position: pt.position,
        age: randomInRange(19, 24),
        potential: 'B',
        earlyGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        midGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        lateGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        consistency: randomInRange(pt.techRange[0], pt.techRange[1]),
        adaptation: randomInRange(pt.techRange[0], pt.techRange[1]),
        mentality: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        leadership: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        coachability: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        lanExperience: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        form: 5,
        morale: 7,
        fatigue: 0,
        xp: 0,
        marketValue: randomInRange(80000, 150000),
        isFreeAgent: false,
        isStarter: true,
      },
    });
  }
}
```

---

## Tarefa 4 — Schemas Zod (`apps/api/src/modules/season/season.schemas.ts`)

```ts
import { z } from 'zod';

export const chooseLeagueSchema = z.object({
  regionSlug: z.string().min(1),       // 'cblol' (futuro: 'lck', 'lpl', etc.)
  teamName: z.string().min(2).max(30), // nome do time do user
});

export type ChooseLeagueInput = z.infer<typeof chooseLeagueSchema>;
```

---

## Tarefa 5 — Atualizar Season Service (`season.service.ts`)

### 5.1 — `getSeasonSummary(userId): Promise<SeasonSummary>`

Retorna resumo da ultima temporada finalizada — para a tela de fim de temporada:

```ts
interface SeasonSummary {
  seasonId: string;
  year: number;
  // Resultados do user
  team: {
    id: string;
    name: string;
    leaguePlacement: number;
  };
  splits: {
    number: number;
    placement: number;
    wins: number;
    losses: number;
  }[];
  tournaments: {
    name: string;
    type: string;
    finalPosition: number | null;
    participated: boolean;
  }[];
  // Prestige
  prestigeXpEarned: number;
  prestigeLevel: number;
  prestigeXp: number;
  // Status
  canChooseLeague: boolean;
}

export async function getSeasonSummary(userId: string): Promise<SeasonSummary> {
  // 1. Busca a ultima season finished
  const season = await prisma.season.findFirst({
    where: { status: 'finished' },
    orderBy: { year: 'desc' },
  });
  if (!season) throw new NotFoundError('No finished season found');

  // 2. Busca o time do user nessa season
  const userTeam = await prisma.team.findFirst({
    where: {
      userId,
      league: { seasonId: season.id },
    },
  });
  if (!userTeam) throw new NotFoundError('User had no team in the last season');

  // 3. Busca league e splits
  const league = await prisma.league.findFirst({
    where: { seasonId: season.id },
    include: { splits: { orderBy: { number: 'asc' } } },
  });
  if (!league) throw new NotFoundError('No league found for season');

  // 4. Calcula placement e W/L por split
  const splitResults = [];
  for (const split of league.splits) {
    const matches = await prisma.match.findMany({
      where: { splitId: split.id, status: 'finished' },
    });

    const splitTeamIds = new Set(matches.flatMap((m) => [m.teamHomeId, m.teamAwayId]));
    const statsMap = new Map<string, { wins: number; losses: number }>();
    for (const id of splitTeamIds) {
      statsMap.set(id, { wins: 0, losses: 0 });
    }
    for (const match of matches) {
      const h = statsMap.get(match.teamHomeId);
      const a = statsMap.get(match.teamAwayId);
      if (!h || !a) continue;
      if ((match.scoreHome ?? 0) > (match.scoreAway ?? 0)) { h.wins++; a.losses++; }
      else { a.wins++; h.losses++; }
    }

    const sorted = [...statsMap.entries()]
      .sort(([, a], [, b]) => b.wins - a.wins);
    const pos = sorted.findIndex(([id]) => id === userTeam.id);
    const userStats = statsMap.get(userTeam.id) ?? { wins: 0, losses: 0 };

    splitResults.push({
      number: split.number,
      placement: pos >= 0 ? pos + 1 : sorted.length,
      wins: userStats.wins,
      losses: userStats.losses,
    });
  }

  // 5. Busca resultados em torneios
  const tournaments = await prisma.tournament.findMany({
    where: { seasonId: season.id },
    include: {
      participants: {
        where: { teamId: userTeam.id },
      },
    },
    orderBy: { startDay: 'asc' },
  });

  const tournamentResults = tournaments.map((t) => ({
    name: t.name,
    type: t.type,
    finalPosition: t.participants[0]?.finalPosition ?? null,
    participated: t.participants.length > 0,
  }));

  // 6. Busca user atualizado
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User not found');

  // 7. Verifica se pode escolher nova liga (nao tem season ativa)
  const activeSeason = await prisma.season.findFirst({ where: { status: 'active' } });

  // 8. Calcula XP earned (diferenca entre XP atual e anterior — simplificado)
  // O end-season ja salvou o XP atualizado, entao calculamos aqui o que foi ganho
  const lastPlacement = splitResults[splitResults.length - 1]?.placement ?? 10;
  const prestigeXpEarned = await recalculatePrestigeXp(userTeam.id, lastPlacement, season.id);

  return {
    seasonId: season.id,
    year: season.year,
    team: {
      id: userTeam.id,
      name: userTeam.name,
      leaguePlacement: lastPlacement,
    },
    splits: splitResults,
    tournaments: tournamentResults,
    prestigeXpEarned,
    prestigeLevel: user.prestigeLevel,
    prestigeXp: user.prestigeXp,
    canChooseLeague: !activeSeason,
  };
}
```

**Nota:** `recalculatePrestigeXp` reutiliza a mesma logica de `calculatePrestigeXp` do end-season job (importada ou duplicada como funcao pura).

### 5.2 — `chooseLeague(userId, input): Promise<NewSeasonResult>`

Cria nova temporada com league, time do user e times IA:

```ts
interface NewSeasonResult {
  seasonId: string;
  year: number;
  leagueId: string;
  teamId: string;
  teamName: string;
}

export async function chooseLeague(
  userId: string,
  input: ChooseLeagueInput,
): Promise<NewSeasonResult> {
  // 1. Verificar que nao existe season ativa
  const activeSeason = await prisma.season.findFirst({ where: { status: 'active' } });
  if (activeSeason) {
    throw new BadRequestError('There is already an active season');
  }

  // 2. Verificar que a regiao existe
  const region = await prisma.region.findUnique({
    where: { slug: input.regionSlug },
  });
  if (!region) throw new NotFoundError(`Region "${input.regionSlug}" not found`);

  // 3. Determinar year da nova season
  const lastSeason = await prisma.season.findFirst({
    orderBy: { year: 'desc' },
  });
  const newYear = (lastSeason?.year ?? 0) + 1;

  // 4. Criar Season
  const season = await prisma.season.create({
    data: {
      year: newYear,
      status: 'active',
      currentDay: 1,
    },
  });

  // 5. Criar League
  const league = await prisma.league.create({
    data: {
      seasonId: season.id,
      regionId: region.id,
      status: 'active',
    },
  });

  // 6. Criar 3 Splits
  const splitDefs = [
    { number: 1, startDay: 6, endDay: 55 },
    { number: 2, startDay: 71, endDay: 120 },
    { number: 3, startDay: 141, endDay: 215 },
  ];
  for (const s of splitDefs) {
    await prisma.split.create({
      data: {
        leagueId: league.id,
        number: s.number,
        status: 'scheduled',
        startDay: s.startDay,
        endDay: s.endDay,
      },
    });
  }

  // 7. Criar time do user
  const userTeam = await prisma.team.create({
    data: {
      leagueId: league.id,
      userId,
      name: input.teamName,
      isAi: false,
      budget: 500000,
      coins: 1000,
      gameStyle: 'balanced',
      synergy: 3,
      monthsTogether: 0,
    },
  });

  // 8. Gerar jogadores para o time do user
  await generateUserTeamPlayers(userTeam.id);

  // 9. Gerar 9 times IA
  await generateAiTeamsForLeague(league.id);

  return {
    seasonId: season.id,
    year: newYear,
    leagueId: league.id,
    teamId: userTeam.id,
    teamName: input.teamName,
  };
}
```

### 5.3 — Atualizar `getCurrentSeason()` para lidar com estado "entre seasons"

Se nao ha season ativa, em vez de `NotFoundError`, retornar um status indicativo:

```ts
export async function getCurrentSeason() {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
    include: {
      leagues: {
        include: {
          splits: { orderBy: { number: 'asc' } },
        },
      },
    },
  });

  // Se nao ha season ativa, retorna estado "between_seasons"
  if (!season) {
    const lastSeason = await prisma.season.findFirst({
      where: { status: 'finished' },
      orderBy: { year: 'desc' },
    });
    return {
      id: null,
      year: lastSeason?.year ?? 0,
      currentDay: 0,
      status: 'between_seasons' as const,
      splits: [],
      currentPhase: 'choose_league',
      nextEvent: null,
      matchesToday: 0,
    };
  }

  // ... restante da logica existente (sem mudancas)
}
```

---

## Tarefa 6 — Atualizar Season Routes (`season.routes.ts`)

```ts
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { chooseLeagueSchema } from './season.schemas.js';
import * as seasonService from './season.service.js';

export async function seasonRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  // Existentes
  app.get('/current', async () => {
    return seasonService.getCurrentSeason();
  });

  app.post('/advance-day', async () => {
    return seasonService.advanceDay();
  });

  // Novos
  app.get('/summary', async (request) => {
    const { userId } = request.user as { userId: string };
    return seasonService.getSeasonSummary(userId);
  });

  app.post('/choose-league', async (request) => {
    const { userId } = request.user as { userId: string };
    const input = chooseLeagueSchema.parse(request.body);
    return seasonService.chooseLeague(userId, input);
  });
}
```

---

## Tarefa 7 — Atualizar Filas e Workers

### 7.1 — `queues.ts` — Adicionar fila

```ts
export const endSeasonQueue = new Queue('end-season', { connection });
```

### 7.2 — `workers.ts` — Adicionar worker

```ts
import { processEndSeason } from './end-season.job.js';

// Dentro de startWorkers():
const endSeasonWorker = new Worker('end-season', processEndSeason, {
  connection,
  concurrency: 1,
});

// Adicionar ao array de workers:
for (const worker of [
  advanceDayWorker,
  simulateRoundWorker,
  updateStatesWorker,
  simulateTournamentWorker,
  endSeasonWorker,
]) {
  // ...
}
```

### 7.3 — Graceful shutdown

Adicionar no `server.ts`:

```ts
import { endSeasonQueue } from './jobs/queues.js';

// No shutdown:
await endSeasonQueue.close();
```

---

## Tarefa 8 — Extrair Prestige Helpers

### 8.1 — `apps/api/src/jobs/helpers/prestige.ts`

Extrair as funcoes de calculo de prestige para um helper compartilhado, usado tanto pelo end-season job quanto pelo season service (para o summary):

```ts
export const LEAGUE_PLACEMENT_XP: Record<number, number> = { ... };
export const TOURNAMENT_POSITION_XP: Record<string, Record<number, number>> = { ... };
export const SEASON_COMPLETION_XP = 100;
export const PRESTIGE_THRESHOLDS = [ ... ];

export function calculatePrestigeLevel(totalXp: number): number { ... }

// Funcao pura que calcula XP — usada pelo job e pelo service
export async function calculatePrestigeXp(
  teamId: string,
  leaguePlacement: number,
  seasonId: string,
): Promise<number> { ... }
```

---

## Tarefa 9 — Testes

### 9.1 — Testes unitarios

**`end-season.test.ts`**
- Season com status 'active' e processada corretamente
- League marcada como 'finished'
- Todos os splits marcados como 'finished'
- Prestige XP calculado corretamente para placement 1 (500 XP base)
- Prestige XP calculado corretamente para placement 10 (15 XP base)
- XP de torneios somado corretamente (ex: Worlds champion = +1000)
- XP de Regional Cup somado (ex: champion = +150)
- Season completion bonus (+100) sempre aplicado
- Prestige level atualizado conforme thresholds
- User sem time na season nao causa erro
- Season ja finished nao e re-processada

**`prestige.test.ts`**
- `calculatePrestigeLevel(0)` retorna 1
- `calculatePrestigeLevel(500)` retorna 2
- `calculatePrestigeLevel(1199)` retorna 2
- `calculatePrestigeLevel(1200)` retorna 3
- `calculatePrestigeLevel(15000)` retorna 10
- `calculatePrestigeLevel(99999)` retorna 10
- LEAGUE_PLACEMENT_XP cobre positions 1-10
- TOURNAMENT_POSITION_XP cobre todos os torneios

**`generate-ai-teams.test.ts`**
- Gera exatamente 9 times IA para a league
- Cada time tem exatamente 5 jogadores (1 por posicao)
- Todos os times sao isAi: true
- Atributos tecnicos dentro das faixas definidas
- Atributos mentais dentro das faixas definidas
- Estado inicial correto (form 5, morale 7, fatigue 0)
- Nenhum jogador e free agent

**`choose-league.test.ts`**
- Cria nova season com year correto (last + 1)
- Cria league vinculada a season e regiao
- Cria 3 splits com dias corretos
- Cria time do user com userId vinculado e isAi: false
- Time do user tem 5 jogadores (1 por posicao)
- Gera 9 times IA na mesma league
- Erro se ja existe season ativa (BadRequestError)
- Erro se regiao nao existe (NotFoundError)
- Primeira temporada (sem season anterior) cria year 1

### 9.2 — Testes de integracao

**`season-end-flow.test.ts`**
- GET /api/season/summary retorna resumo da season finalizada
- GET /api/season/summary sem season finalizada retorna 404
- GET /api/season/summary inclui placement correto em cada split
- GET /api/season/summary inclui resultados de torneios
- GET /api/season/summary mostra prestigeXpEarned e nivel
- POST /api/season/choose-league cria season + league + time + splits
- POST /api/season/choose-league com season ativa retorna 400
- POST /api/season/choose-league com regiao invalida retorna 404
- POST /api/season/choose-league sem auth retorna 401
- GET /api/season/current retorna 'between_seasons' quando nao ha season ativa
- GET /api/season/current retorna season ativa apos choose-league

### 9.3 — Teste de fluxo completo

**`end-to-end-season.test.ts`**
- Setup: season ativa dia 240, splits finished, torneios finished com resultados
- Avanca para dia 241 -> end-season job enfileirado
- Verifica que season ficou com status 'finished'
- Verifica que league ficou com status 'finished'
- Verifica que user recebeu prestige XP
- GET /api/season/summary retorna dados corretos
- GET /api/season/current retorna 'between_seasons'
- POST /api/season/choose-league com regionSlug 'cblol' cria nova season
- Nova season tem year incrementado
- Nova season tem 10 times (1 user + 9 IA)
- GET /api/season/current retorna nova season ativa com dia 1
- POST /api/season/advance-day funciona na nova season

---

## Decisoes Tecnicas

- **end-season como job separado (nao inline no advance-day):** O processamento de fim de temporada envolve multiplas queries e calculos. Separar em job proprio isola a logica, facilita testes e permite retry em caso de falha, sem re-executar o advance-day.
- **Prestige XP baseado em placement + torneios:** Conforme GDD, o prestigio reflete a performance geral na temporada. A tabela de recompensas prioriza Worlds (1000 XP) > MSI (600) > First Stand (400) > Regional Cup (150), com bonus por completar a temporada (100). Isso garante que o jogador sempre ganha algo.
- **Geracao de times IA com faixas de atributos (nao valores fixos):** Usar ranges em vez de valores fixos do seed cria variabilidade entre temporadas. O time LOUD da temporada 2 tera jogadores com atributos ligeiramente diferentes da temporada 1.
- **Time do user com jogadores genericos (potential B):** O user comeca cada temporada com um time modesto. A progressao vem do mercado (Fase 7) e das decisoes taticas. Isso incentiva o loop de jogo.
- **Estado 'between_seasons' no getCurrentSeason:** Em vez de retornar 404, retornamos um objeto com status indicativo. Isso facilita o frontend (Fase 8) exibir a tela de "escolha de liga" sem precisar tratar erros.
- **chooseLeague valida season ativa:** Apenas uma season pode estar ativa por vez. Isso simplifica todas as queries do sistema que buscam `status: 'active'`.
- **Dados historicos preservados:** Seasons, leagues, teams e matches anteriores nao sao deletados. Isso permite futura implementacao de historico/estatisticas entre temporadas.
- **Splits com mesmos dias em todas as temporadas:** O calendario segue sempre a mesma estrutura (6-55, 71-120, 141-215) conforme ARCH secao 5.3. Isso simplifica o advance-day que ja tem essas regras hardcoded.

---

## Variaveis de Ambiente

Nenhuma nova variavel necessaria. O job end-season reutiliza a infraestrutura Redis/BullMQ existente.

---

## Ordem de Implementacao

1. `jobs/helpers/prestige.ts` — constantes e funcoes puras de prestige (sem dependencia)
2. `jobs/end-season.job.ts` — worker end-season + testes unitarios
3. `jobs/generate-ai-teams.ts` — geracao de times IA + testes unitarios
4. `jobs/queues.ts` — adicionar `endSeasonQueue`
5. `jobs/workers.ts` — registrar worker end-season
6. `jobs/advance-day.job.ts` — substituir logica do dia 241 por enfileiramento
7. `modules/season/season.schemas.ts` — schemas Zod para choose-league
8. `modules/season/season.service.ts` — adicionar `getSeasonSummary` e `chooseLeague`
9. `modules/season/season.routes.ts` — adicionar rotas GET /summary e POST /choose-league
10. `server.ts` — graceful shutdown da nova fila
11. Testes de integracao + fluxo completo
