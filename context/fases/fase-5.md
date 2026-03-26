# Fase 5 — API + Jobs: Torneios (First Stand, MSI, Worlds, Regional Cup)

**Status:** Concluída
**Objetivo:** Torneio gera bracket, simula fases e encerra corretamente.
**Critério de conclusão:** Torneio completo simulável do início ao fim com bracket persistido. Testes automatizados passam.

---

## Estrutura de Arquivos

```
apps/api/src/
├── jobs/
│   ├── queues.ts                          # + simulateTournamentQueue (ATUALIZAR)
│   ├── workers.ts                         # + simulateTournament worker (ATUALIZAR)
│   ├── advance-day.job.ts                 # + detecção de torneios e criação automática (ATUALIZAR)
│   ├── simulate-tournament.job.ts         # NOVO: processa fase do torneio (grupos/knockout)
│   └── generate-international-teams.ts    # NOVO: gera times IA de LCK, LPL, LEC, LCS
├── modules/
│   └── tournament/
│       ├── tournament.routes.ts           # NOVO: rotas GET /api/tournaments/*
│       ├── tournament.service.ts          # NOVO: lógica de negócio
│       └── tournament.schemas.ts          # NOVO: schemas Zod
└── app.ts                                 # + registro de tournamentRoutes (ATUALIZAR)
```

---

## Pré-requisitos (já implementados)

O que já existe e será reutilizado:

- **Prisma Models:** `Tournament`, `TournamentParticipant`, `TournamentMatch`, `TournamentMatchHighlight` (schema completo)
- **Simulation Engine:** `simulateTournament()`, `runGroupStage()`, `runKnockoutStage()` (testados)
- **Tipos:** `TournamentInput`, `TournamentResult`, `TournamentMatchResult` (em `@oesm/simulation-engine`)
- **Shared Types:** `TournamentStatus`, `TournamentType`, `TournamentStage` (em `@oesm/shared-types`)
- **Jobs:** infraestrutura BullMQ com `advance-day`, `simulate-round`, `update-player-states`
- **Helpers:** `buildTeamSnapshot()`, `buildPlayerSnapshot()` (em `simulate-round.job.ts`)

---

## Tarefa 1 — Geração de Times IA Internacionais (`generate-international-teams.ts`)

### 1.1 — Conceito

O MVP tem apenas a liga CBLOL com 10 times reais. Para os torneios internacionais, é necessário gerar times IA representando LCK, LPL, LEC e LCS. Esses times **não existem no banco** durante os splits — são criados on-demand quando o torneio é instanciado.

### 1.2 — Força dos times por tier de região

Os atributos dos jogadores gerados refletem o tier da região (conforme GDD seção 2.3):

| Região | Tier | Faixa de atributos técnicos | Faixa de atributos mentais |
|--------|------|-----------------------------|----------------------------|
| LCK    | major | 72-92 | 70-90 |
| LPL    | major | 70-90 | 65-85 |
| LEC    | major | 65-85 | 60-80 |
| LCS    | major | 62-82 | 58-78 |
| CBLOL  | minor | (times reais do seed — ~50-80) | (~50-80) |

### 1.3 — Pools de times por região

Cada região terá um pool de nomes de times reconhecíveis (IA):

```ts
const INTERNATIONAL_TEAM_POOLS = {
  lck: [
    { name: 'T1', gameStyle: 'balanced' },
    { name: 'Gen.G', gameStyle: 'teamfight' },
    { name: 'Hanwha Life', gameStyle: 'aggressive' },
    { name: 'DRX', gameStyle: 'balanced' },
  ],
  lpl: [
    { name: 'JDG', gameStyle: 'aggressive' },
    { name: 'Bilibili Gaming', gameStyle: 'teamfight' },
    { name: 'Top Esports', gameStyle: 'aggressive' },
    { name: 'Weibo Gaming', gameStyle: 'splitpush' },
  ],
  lec: [
    { name: 'G2 Esports', gameStyle: 'aggressive' },
    { name: 'Fnatic', gameStyle: 'teamfight' },
    { name: 'MAD Lions', gameStyle: 'balanced' },
  ],
  lcs: [
    { name: 'Cloud9', gameStyle: 'balanced' },
    { name: 'Team Liquid', gameStyle: 'teamfight' },
    { name: 'FlyQuest', gameStyle: 'aggressive' },
  ],
};
```

### 1.4 — `generateInternationalTeam(regionSlug, seed): Promise<Team>`

Cria um Team + 5 Players no banco com atributos gerados aleatoriamente dentro das faixas da região.

```ts
interface GenerateTeamOptions {
  seasonId: string;
  leagueId: string;         // league da season (para vincular o Team)
  regionSlug: string;       // 'lck' | 'lpl' | 'lec' | 'lcs'
  seed: number;             // 1 = melhor da região, 2 = segundo, etc.
  tournamentId: string;
}

async function generateInternationalTeam(options: GenerateTeamOptions): Promise<{
  team: Team;
  participant: TournamentParticipant;
}> {
  // 1. Seleciona nome/estilo do pool baseado no seed
  const pool = INTERNATIONAL_TEAM_POOLS[options.regionSlug];
  const teamDef = pool[options.seed - 1]; // seed 1 = primeiro do pool

  // 2. Define faixas de atributos baseadas na região
  const ranges = REGION_ATTRIBUTE_RANGES[options.regionSlug];

  // 3. Gera atributos — seed 1 fica na metade superior da faixa, seed 2+ na metade inferior
  const seedBonus = options.seed === 1 ? 0.6 : 0.3; // percentual da faixa

  // 4. Cria Team no banco (isAi = true, leagueId da season)
  const team = await prisma.team.create({
    data: {
      leagueId: options.leagueId,
      name: teamDef.name,
      isAi: true,
      gameStyle: teamDef.gameStyle,
      synergy: randomInRange(8, 14),      // times internacionais têm alta sinergia
      monthsTogether: randomInRange(6, 12),
      budget: 0,                          // não participam do mercado
    },
  });

  // 5. Gera 5 jogadores (top, jungle, mid, adc, support)
  const positions = ['top', 'jungle', 'mid', 'adc', 'support'];
  for (const position of positions) {
    await prisma.player.create({
      data: {
        teamId: team.id,
        nickname: generateNickname(options.regionSlug, position),
        nationality: REGION_NATIONALITY[options.regionSlug],
        position,
        age: randomInRange(19, 25),
        potential: options.seed === 1 ? 'S' : 'A',
        earlyGame: randomInFaixa(ranges.tech, seedBonus),
        midGame: randomInFaixa(ranges.tech, seedBonus),
        lateGame: randomInFaixa(ranges.tech, seedBonus),
        consistency: randomInFaixa(ranges.tech, seedBonus),
        adaptation: randomInFaixa(ranges.tech, seedBonus),
        mentality: randomInFaixa(ranges.mental, seedBonus),
        leadership: randomInFaixa(ranges.mental, seedBonus),
        coachability: randomInFaixa(ranges.mental, seedBonus),
        lanExperience: randomInFaixa(ranges.mental, seedBonus + 0.1), // internacionais têm mais LAN exp
        form: randomInRange(5, 8),
        morale: randomInRange(6, 9),
        fatigue: 0,
        xp: randomInRange(100, 500),
        isStarter: true,
        marketValue: 0,
        isFreeAgent: false,
      },
    });
  }

  // 6. Cria TournamentParticipant
  const participant = await prisma.tournamentParticipant.create({
    data: {
      tournamentId: options.tournamentId,
      teamId: team.id,
      regionSlug: options.regionSlug,
      seed: options.seed,
    },
  });

  return { team, participant };
}
```

### 1.5 — Geração de nicknames

Pool de nicknames por região (para evitar nomes genéricos):

```ts
const NICKNAME_POOLS: Record<string, string[]> = {
  lck: ['Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 'Chovy', 'Peyz', 'Lehends', 'Doran', 'Peanut', 'Zeka', 'Viper', 'Delight', 'Kiin', 'Canyon'],
  lpl: ['Bin', 'Kanavi', 'Knight', 'Ruler', 'ON', 'Breathe', 'Xun', 'Yagao', 'Elk', 'Hang', 'TheShy', 'Tarzan', 'Scout', 'JackeyLove', 'Meiko'],
  lec: ['BrokenBlade', 'Jankos', 'Caps', 'Hans Sama', 'Mikyx', 'Elyoya', 'Humanoid', 'Comp', 'Hylissang', 'Odoamne'],
  lcs: ['Fudge', 'Blaber', 'Jojopyun', 'Berserker', 'Vulcan', 'Impact', 'Santorin', 'Bjergsen', 'Yeon', 'CoreJJ'],
};
```

Cada jogador usa um nickname único do pool, selecionado sem repetição por torneio.

### 1.6 — Limpeza de times internacionais

Após o torneio terminar (`status = 'finished'`), os times internacionais gerados **permanecem no banco** (para consulta de histórico), mas são marcados para que não interfiram em outras queries (já são `isAi = true` e não pertencem à liga CBLOL no sentido operacional — eles pertencem à mesma league por FK, mas não participam de splits).

**Decisão de design:** Para simplificar, os times internacionais são criados na mesma `league` da season (há apenas 1 league no MVP). Eles não têm partidas de Split — só partidas de Tournament. Queries de standings/schedule já filtram por `splitId`, então não há conflito.

---

## Tarefa 2 — Criação Automática de Torneios no advance-day

### 2.1 — Configuração dos torneios

Definição dos 3 torneios internacionais + Regional Cup por split:

```ts
const TOURNAMENT_CONFIG = [
  // Split 1
  {
    name: 'First Stand',
    type: 'international',
    splitNumber: 1,
    startDay: 56,
    endDay: 65,
    slots: { lck: 2, lpl: 2, lec: 1, lcs: 1, cblol: 1 },  // 7 times internacionais
    format: 'groups_then_knockout' as const,
    groupCount: 2,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 1',
    type: 'regional_cup',
    splitNumber: 1,
    startDay: 56,
    endDay: 65,
    slots: {},  // todos os times CBLOL não classificados
    format: 'single_elimination' as const,
  },
  // Split 2
  {
    name: 'MSI',
    type: 'international',
    splitNumber: 2,
    startDay: 121,
    endDay: 135,
    slots: { lck: 2, lpl: 2, lec: 1, lcs: 1, cblol: 1 },
    format: 'groups_then_knockout' as const,
    groupCount: 2,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 2',
    type: 'regional_cup',
    splitNumber: 2,
    startDay: 121,
    endDay: 135,
    slots: {},
    format: 'single_elimination' as const,
  },
  // Split 3
  {
    name: 'Worlds',
    type: 'international',
    splitNumber: 3,
    startDay: 216,
    endDay: 240,
    slots: { lck: 3, lpl: 3, lec: 2, lcs: 2, cblol: 2 },  // 12 times (mais vagas no Worlds)
    format: 'groups_then_knockout' as const,
    groupCount: 4,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 3',
    type: 'regional_cup',
    splitNumber: 3,
    startDay: 216,
    endDay: 240,
    slots: {},
    format: 'single_elimination' as const,
  },
];
```

### 2.2 — `createTournament(config, seasonId): Promise<Tournament>`

Chamada pelo advance-day no `startDay` do torneio:

```ts
async function createTournament(
  config: TournamentConfigEntry,
  seasonId: string,
): Promise<void> {
  // 1. Cria o Tournament no banco
  const tournament = await prisma.tournament.create({
    data: {
      seasonId,
      name: config.name,
      type: config.type,
      status: 'scheduled',
      splitNumber: config.splitNumber,
      startDay: config.startDay,
      endDay: config.endDay,
    },
  });

  // 2. Busca a league da season (há apenas 1 no MVP)
  const league = await prisma.league.findFirst({
    where: { seasonId },
  });
  if (!league) throw new Error('No league found');

  if (config.type === 'international') {
    // 3a. Identifica top N do CBLOL no split que acabou de terminar
    const cblolSlots = config.slots.cblol ?? 1;
    const topCblolTeams = await getTopTeamsFromSplit(league.id, config.splitNumber, cblolSlots);

    // 3b. Registra times do CBLOL como participantes
    for (let i = 0; i < topCblolTeams.length; i++) {
      await prisma.tournamentParticipant.create({
        data: {
          tournamentId: tournament.id,
          teamId: topCblolTeams[i].teamId,
          regionSlug: 'cblol',
          seed: i + 1,
        },
      });
    }

    // 3c. Gera times IA internacionais para cada região
    for (const [regionSlug, slotCount] of Object.entries(config.slots)) {
      if (regionSlug === 'cblol') continue;  // já processado acima
      for (let seed = 1; seed <= slotCount; seed++) {
        await generateInternationalTeam({
          seasonId,
          leagueId: league.id,
          regionSlug,
          seed,
          tournamentId: tournament.id,
        });
      }
    }
  } else {
    // 3d. Regional Cup — todos os times CBLOL não classificados para o internacional
    const internationalTournament = await prisma.tournament.findFirst({
      where: {
        seasonId,
        type: 'international',
        splitNumber: config.splitNumber,
      },
      include: { participants: true },
    });

    const classifiedTeamIds = new Set(
      internationalTournament?.participants
        .filter((p) => p.regionSlug === 'cblol')
        .map((p) => p.teamId) ?? [],
    );

    const allCblolTeams = await prisma.team.findMany({
      where: { leagueId: league.id, isAi: true },
    });

    // Inclui também o time do jogador se ele não classificou
    const userTeam = await prisma.team.findFirst({
      where: { leagueId: league.id, isAi: false },
    });

    const regionalTeams = [
      ...allCblolTeams.filter((t) => !classifiedTeamIds.has(t.id)),
      ...(userTeam && !classifiedTeamIds.has(userTeam.id) ? [userTeam] : []),
    ];

    for (let i = 0; i < regionalTeams.length; i++) {
      await prisma.tournamentParticipant.create({
        data: {
          tournamentId: tournament.id,
          teamId: regionalTeams[i].id,
          regionSlug: 'cblol',
          seed: i + 1,
        },
      });
    }
  }

  // 4. Atualiza status para 'groups' (ou 'playoffs' se single_elimination)
  await prisma.tournament.update({
    where: { id: tournament.id },
    data: {
      status: config.format === 'single_elimination' ? 'playoffs' : 'groups',
    },
  });
}
```

### 2.3 — `getTopTeamsFromSplit(leagueId, splitNumber, count): Promise<Standing[]>`

Reutiliza lógica similar ao `getStandings` do league.service, retornando os top N times:

```ts
async function getTopTeamsFromSplit(
  leagueId: string,
  splitNumber: number,
  count: number,
): Promise<{ teamId: string; teamName: string; wins: number }[]> {
  const split = await prisma.split.findFirst({
    where: { leagueId, number: splitNumber },
  });
  if (!split) throw new Error(`Split ${splitNumber} not found`);

  const matches = await prisma.match.findMany({
    where: { splitId: split.id, status: 'finished' },
  });

  // Calcula standings (mesma lógica do league.service)
  const statsMap = new Map<string, { teamId: string; wins: number; losses: number }>();
  // ... (igual ao getStandings existente)

  // Retorna top N ordenados por wins desc
  return [...statsMap.values()]
    .sort((a, b) => b.wins - a.wins)
    .slice(0, count);
}
```

### 2.4 — Atualização do advance-day.job.ts

Adicionar detecção de início de torneio entre os passos 5 e 6 atuais:

```ts
// Novo passo: Verificar início de torneio
for (const config of TOURNAMENT_CONFIG) {
  if (newDay === config.startDay) {
    // Verifica se o torneio já não foi criado
    const existing = await prisma.tournament.findFirst({
      where: {
        seasonId: season.id,
        name: config.name,
      },
    });
    if (!existing) {
      await createTournament(config, season.id);
      events.push(`Tournament "${config.name}" created`);
    }
  }
}

// Novo passo: Verificar torneios ativos para simular
const activeTournaments = await prisma.tournament.findMany({
  where: {
    seasonId: season.id,
    startDay: { lte: newDay },
    endDay: { gte: newDay },
    status: { not: 'finished' },
  },
});
for (const tournament of activeTournaments) {
  await simulateTournamentQueue.add('simulate-tournament', {
    tournamentId: tournament.id,
    day: newDay,
  });
  events.push(`Tournament "${tournament.name}" simulation queued`);
}
```

---

## Tarefa 3 — simulate-tournament Job (`simulate-tournament.job.ts`)

### 3.1 — Job data

```ts
interface SimulateTournamentData {
  tournamentId: string;
  day: number;
}
```

### 3.2 — Worker simulate-tournament

O torneio é processado de forma condensada: em cada dia dentro do intervalo do torneio, processa-se uma rodada. A lógica determina o que simular com base no status atual.

```ts
export const processSimulateTournament: Processor<SimulateTournamentData> = async (
  job: Job<SimulateTournamentData>,
) => {
  const { tournamentId, day } = job.data;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      participants: { include: { team: { include: { players: { where: { isStarter: true } } } } } },
      matches: true,
    },
  });

  if (!tournament || tournament.status === 'finished') return;

  // Verifica se já há partidas não simuladas para este dia
  const pendingMatches = tournament.matches.filter(
    (m) => m.scheduledDay === day && m.status === 'scheduled',
  );

  if (pendingMatches.length > 0) {
    // Simula as partidas pendentes do dia
    await simulateTournamentMatches(pendingMatches, tournament);
    return;
  }

  // Se não há partidas pendentes, verifica se precisa gerar a próxima rodada
  if (tournament.status === 'groups') {
    await processGroupStage(tournament, day);
  } else if (tournament.status === 'playoffs') {
    await processKnockoutStage(tournament, day);
  }
};
```

### 3.3 — Abordagem simplificada: simular o torneio completo de uma vez

Para o MVP, em vez de simular rodada por rodada ao longo dos dias, adotamos uma abordagem pragmática: **o torneio inteiro é simulado no primeiro dia (startDay)** usando `simulateTournament()` do engine, e os resultados são distribuídos nos dias subsequentes para persistência.

```ts
async function runFullTournament(tournament: TournamentWithParticipants): Promise<void> {
  // 1. Monta TeamSnapshot[] de todos os participantes
  const teamSnapshots: TeamSnapshot[] = tournament.participants.map((p) =>
    buildTeamSnapshot(p.team),
  );

  // 2. Determina formato
  const format = tournament.participants.length <= 4
    ? 'single_elimination'
    : 'groups_then_knockout';

  const groupCount = tournament.name === 'Worlds' ? 4 : 2;
  const advancePerGroup = 2;

  // 3. Chama simulateTournament() do engine
  const input: TournamentInput = {
    teams: teamSnapshots,
    format,
    groupCount,
    advancePerGroup,
  };
  const result = simulateTournament(input);

  // 4. Persiste TournamentMatch para cada partida
  const matchesPerDay = Math.ceil(result.matches.length / (tournament.endDay - tournament.startDay + 1));
  let currentDay = tournament.startDay;
  let matchesOnDay = 0;

  for (const matchResult of result.matches) {
    const tournamentMatch = await prisma.tournamentMatch.create({
      data: {
        tournamentId: tournament.id,
        teamAId: matchResult.teamAId,
        teamBId: matchResult.teamBId,
        stage: matchResult.stage,
        scoreA: matchResult.scoreA,
        scoreB: matchResult.scoreB,
        scheduledDay: currentDay,
        status: 'finished',
      },
    });

    // Persiste highlights
    if (matchResult.highlights.length > 0) {
      await prisma.tournamentMatchHighlight.createMany({
        data: matchResult.highlights.map((h) => ({
          matchId: tournamentMatch.id,
          phase: h.phase,
          text: h.text,
        })),
      });
    }

    matchesOnDay++;
    if (matchesOnDay >= matchesPerDay) {
      matchesOnDay = 0;
      currentDay++;
    }
  }

  // 5. Persiste finalPosition nos TournamentParticipant
  for (const standing of result.finalStandings) {
    await prisma.tournamentParticipant.updateMany({
      where: {
        tournamentId: tournament.id,
        teamId: standing.teamId,
      },
      data: { finalPosition: standing.position },
    });
  }

  // 6. Atualiza status do torneio para 'finished'
  await prisma.tournament.update({
    where: { id: tournament.id },
    data: { status: 'finished' },
  });
}
```

### 3.4 — Fluxo completo do job

```ts
export const processSimulateTournament: Processor<SimulateTournamentData> = async (
  job: Job<SimulateTournamentData>,
) => {
  const { tournamentId, day } = job.data;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      participants: {
        include: {
          team: { include: { players: { where: { isStarter: true } } } },
        },
      },
      matches: true,
    },
  });

  if (!tournament || tournament.status === 'finished') return;

  // Se o torneio ainda não tem partidas, simula tudo de uma vez
  if (tournament.matches.length === 0) {
    await runFullTournament(tournament);
  }
  // Se já foi simulado, não faz nada (torneio completo no primeiro dia)
};
```

---

## Tarefa 4 — Atualização das Filas e Workers

### 4.1 — `queues.ts` — Adicionar fila

```ts
export const simulateTournamentQueue = new Queue('simulate-tournament', { connection });
```

### 4.2 — `workers.ts` — Adicionar worker

```ts
import { processSimulateTournament } from './simulate-tournament.job.js';

// Dentro de startWorkers():
const simulateTournamentWorker = new Worker('simulate-tournament', processSimulateTournament, {
  connection,
  concurrency: 1,  // processar um torneio por vez
});

// Adicionar ao array de workers para logging:
for (const worker of [advanceDayWorker, simulateRoundWorker, updateStatesWorker, simulateTournamentWorker]) {
  // ...
}
```

---

## Tarefa 5 — Módulo Tournament API (`apps/api/src/modules/tournament/`)

### 5.1 — Schemas (`tournament.schemas.ts`)

```ts
import { z } from 'zod';

export const tournamentIdParam = z.object({
  id: z.string().uuid(),
});
```

### 5.2 — Rotas (`tournament.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/tournaments` | Sim | Lista torneios da temporada com status |
| GET | `/api/tournaments/:id` | Sim | Detalhes: participantes, fase, standings |
| GET | `/api/tournaments/:id/bracket` | Sim | Bracket completo com resultados |
| GET | `/api/tournaments/:id/matches` | Sim | Todas as partidas com highlights |

### 5.3 — Service (`tournament.service.ts`)

**`listTournaments()`**
1. Busca Season ativa
2. Busca todos os Tournament da season
3. Inclui: contagem de participantes, status, datas
4. Retorna array ordenado por `startDay`

```ts
// Retorno:
{
  tournaments: [
    {
      id: string;
      name: string;          // 'First Stand' | 'MSI' | 'Worlds' | 'Regional Cup Split N'
      type: string;          // 'international' | 'regional_cup'
      status: string;        // 'scheduled' | 'groups' | 'playoffs' | 'finished'
      splitNumber: number;
      startDay: number;
      endDay: number;
      participantCount: number;
    }
  ]
}
```

**`getTournamentById(tournamentId)`**
1. Busca Tournament com participants + teams
2. Inclui: participants com team.name, regionSlug, seed, finalPosition
3. `NotFoundError` se não existe

```ts
// Retorno:
{
  id: string;
  name: string;
  type: string;
  status: string;
  splitNumber: number;
  startDay: number;
  endDay: number;
  participants: [
    {
      id: string;
      team: { id: string; name: string; gameStyle: string };
      regionSlug: string;
      seed: number;
      finalPosition: number | null;
    }
  ];
}
```

**`getTournamentBracket(tournamentId)`**
1. Busca TournamentMatch agrupadas por stage
2. Ordena: groups → quarterfinals → semifinals → final
3. Para cada match, inclui: teams (nomes), scores, highlights

```ts
// Retorno:
{
  tournamentId: string;
  tournamentName: string;
  stages: {
    groups?: {
      matches: TournamentMatchView[];
    };
    quarterfinals?: {
      matches: TournamentMatchView[];
    };
    semifinals?: {
      matches: TournamentMatchView[];
    };
    final?: {
      match: TournamentMatchView;
    };
  };
}

// Onde:
interface TournamentMatchView {
  id: string;
  teamA: { id: string; name: string; regionSlug?: string };
  teamB: { id: string; name: string; regionSlug?: string };
  scoreA: number | null;
  scoreB: number | null;
  stage: string;
  status: string;
}
```

**`getTournamentMatches(tournamentId)`**
1. Busca TournamentMatch com highlights
2. Ordena por `scheduledDay` e `stage`
3. Inclui highlights (phase, text)

```ts
// Retorno:
{
  matches: [
    {
      id: string;
      teamA: { id: string; name: string };
      teamB: { id: string; name: string };
      scoreA: number | null;
      scoreB: number | null;
      stage: string;
      scheduledDay: number;
      status: string;
      highlights: { phase: string; text: string }[];
    }
  ]
}
```

---

## Tarefa 6 — Integração no Server Bootstrap

### 6.1 — Atualizar `app.ts`

```ts
import { tournamentRoutes } from './modules/tournament/tournament.routes.js';

// Na função buildApp():
app.register(tournamentRoutes, { prefix: '/api/tournaments' });
```

### 6.2 — Graceful shutdown

Adicionar cleanup da nova fila:

```ts
import { simulateTournamentQueue } from './jobs/queues.js';

// No shutdown:
await simulateTournamentQueue.close();
```

---

## Tarefa 7 — Extrair helpers compartilhados

### 7.1 — Mover `buildTeamSnapshot` e `buildPlayerSnapshot` para um shared helper

Os helpers `buildTeamSnapshot` e `buildPlayerSnapshot` existem em `simulate-round.job.ts` e serão reutilizados em `simulate-tournament.job.ts`. Extraí-los para:

```
apps/api/src/jobs/helpers/build-snapshots.ts
```

Conteúdo: mesmas funções e tipos (`TeamWithPlayers`, `PlayerFromPrisma`, `buildPlayerSnapshot`, `buildTeamSnapshot`) atualmente em `simulate-round.job.ts`.

Atualizar os imports em `simulate-round.job.ts` e `simulate-tournament.job.ts`.

---

## Tarefa 8 — Testes

### 8.1 — Testes unitários

**`generate-international-teams.test.ts`**
- Gera time LCK com atributos na faixa correta (72-92 técnicos, 70-90 mentais)
- Gera time LPL com atributos proporcionalmente menores que LCK
- Seed 1 tem atributos mais altos que seed 2
- Cada time gerado tem exatamente 5 jogadores (1 por posição)
- Nicknames não se repetem dentro do mesmo torneio
- gameStyle corresponde ao pool da região

**`simulate-tournament.job.test.ts`**
- Torneio internacional com 8 times simula corretamente (grupos + knockout)
- Torneio Regional Cup com 8 times simula corretamente (single elimination)
- Torneio Worlds com 12 times gera 4 grupos + knockout de 8
- TournamentMatch são criadas com scores e status 'finished'
- TournamentMatchHighlight são persistidos
- TournamentParticipant.finalPosition é preenchido para todos
- Tournament.status muda para 'finished' ao final
- Torneio já finished não é re-processado

**`advance-day-tournaments.test.ts`**
- Dia 56 cria torneio First Stand + Regional Cup Split 1
- Dia 121 cria torneio MSI + Regional Cup Split 2
- Dia 216 cria torneio Worlds + Regional Cup Split 3
- Torneio não é recriado se já existe
- Top N times do CBLOL são identificados corretamente do split
- Times não classificados vão para a Regional Cup
- Times internacionais IA são gerados com atributos corretos

### 8.2 — Testes de integração

**`tournament.routes.test.ts`**
- GET /api/tournaments → 200 com lista de torneios da season ativa
- GET /api/tournaments sem season ativa → lista vazia
- GET /api/tournaments/:id → 200 com detalhes do torneio e participantes
- GET /api/tournaments/:id inexistente → 404
- GET /api/tournaments/:id/bracket → 200 com stages agrupados
- GET /api/tournaments/:id/bracket de torneio sem partidas → 200 com stages vazios
- GET /api/tournaments/:id/matches → 200 com partidas e highlights
- Todas as rotas sem auth → 401

### 8.3 — Teste de fluxo completo

**`tournament-flow.test.ts`**
- Setup: season ativa, split 1 com partidas finalizadas, standings definidos
- Avança para dia 56 → First Stand e Regional Cup criados
- First Stand: 7 participantes (1 CBLOL + 6 internacionais)
- Regional Cup: 9 participantes (times CBLOL restantes)
- Torneios simulados com resultados completos
- Bracket acessível via API com scores corretos
- finalPosition definido para todos os participantes

---

## Decisões Técnicas

- **Simular torneio de uma vez (não dia a dia):** O engine já tem `simulateTournament()` que processa tudo de uma vez. Simular rodada por rodada adicionaria complexidade significativa sem benefício no MVP — o jogador vê os resultados completos quando o torneio termina. Os `scheduledDay` das TournamentMatch são distribuídos para fins de exibição.
- **Times internacionais na mesma league:** Simplifica FK constraints. Times IA internacionais não participam de splits/matches de liga, então não há conflito com queries existentes (que filtram por `splitId`).
- **Geração procedural de atributos:** Faixas por região garantem que LCK > LPL > LEC > LCS > CBLOL em média, mas com variância suficiente para upsets.
- **Regional Cup automática:** Participação automática para todos os não classificados (GDD seção 2.6). Formato `single_elimination` para rapidez.
- **Helpers compartilhados:** `buildTeamSnapshot` e `buildPlayerSnapshot` extraídos para evitar duplicação entre `simulate-round` e `simulate-tournament`.
- **Vagas no Worlds maiores:** Worlds é o evento principal (GDD seção 10.1), com mais participantes (12 vs 7-8 no First Stand/MSI).

---

## Variáveis de Ambiente

Nenhuma nova variável necessária. O job `simulate-tournament` reutiliza a infraestrutura Redis/BullMQ existente.

---

## Ordem de Implementação

1. `jobs/helpers/build-snapshots.ts` — extrair helpers compartilhados de `simulate-round.job.ts`
2. `jobs/generate-international-teams.ts` — geração de times IA + testes
3. `jobs/queues.ts` — adicionar `simulateTournamentQueue`
4. `jobs/simulate-tournament.job.ts` — worker de simulação + testes
5. Atualizar `jobs/advance-day.job.ts` — detecção de torneios + criação automática + testes
6. `jobs/workers.ts` — registrar worker de torneio
7. `modules/tournament/tournament.service.ts` — lógica de consulta
8. `modules/tournament/tournament.routes.ts` + `tournament.schemas.ts` — rotas API
9. `app.ts` — registrar rotas de torneio
10. Testes de integração + fluxo completo
