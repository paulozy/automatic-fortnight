# Fase 4 — Jobs: advance-day + simulate-round

**Status:** Concluída
**Objetivo:** Rodadas simulam automaticamente dia a dia.
**Critério de conclusão:** Job advance-day incrementa dia, detecta partidas e dispara simulate-round que persiste resultados. Testes automatizados passam.

---

## Estrutura de Arquivos

```
apps/api/src/
├── jobs/
│   ├── queues.ts                      # Definição das filas BullMQ + conexão Redis
│   ├── workers.ts                     # Registro e start de todos os workers
│   ├── advance-day.job.ts             # Worker: incrementa dia, detecta eventos do dia
│   ├── simulate-round.job.ts          # Worker: simula partidas do dia e persiste resultados
│   ├── update-player-states.job.ts    # Worker: atualiza form/morale/fatigue/xp pós-partida
│   └── generate-calendar.ts           # Função utilitária: gera calendário round robin
├── modules/
│   └── season/
│       ├── season.routes.ts           # GET /api/season/current, POST /api/season/advance-day
│       └── season.service.ts          # Lógica de negócio da season
└── ...
```

---

## Dependências a Instalar

```bash
npm install --workspace=apps/api bullmq
```

**Justificativa:**
- `bullmq` — filas de jobs baseada em Redis, sem dependências extras. Redis já está no `docker-compose.yml` e o `ioredis` já está instalado.

**Nota:** BullMQ usa Redis internamente e pode reutilizar a mesma instância Redis do auth (já em `shared/redis.ts`). Porém, a best practice é criar conexões separadas para o BullMQ (ele gerencia as próprias conexões).

---

## Tarefa 1 — Filas BullMQ (`apps/api/src/jobs/queues.ts`)

Define as 3 filas e suas conexões com Redis.

```ts
import { Queue } from 'bullmq';

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

export const advanceDayQueue = new Queue('advance-day', { connection });
export const simulateRoundQueue = new Queue('simulate-round', { connection });
export const updatePlayerStatesQueue = new Queue('update-player-states', { connection });
```

**Nota:** As filas são exportadas para uso pela API (enfileirar jobs) e pelos workers (processar jobs).

---

## Tarefa 2 — Geração de Calendário Round Robin (`apps/api/src/jobs/generate-calendar.ts`)

Gera todas as partidas de um split no formato round robin (todos contra todos) e persiste no banco.

### 2.1 — Algoritmo Round Robin

Para N times, o round robin gera `N*(N-1)/2` confrontos únicos. Com 10 times do CBLOL → 45 confrontos por split.

```ts
interface CalendarMatch {
  teamHomeId: string;
  teamAwayId: string;
  scheduledDay: number;
}

function generateRoundRobin(teamIds: string[]): [string, string][] {
  const fixtures: [string, string][] = [];
  for (let i = 0; i < teamIds.length; i++) {
    for (let j = i + 1; j < teamIds.length; j++) {
      fixtures.push([teamIds[i], teamIds[j]]);
    }
  }
  // Shuffle para evitar padrões previsíveis
  for (let i = fixtures.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [fixtures[i], fixtures[j]] = [fixtures[j], fixtures[i]];
  }
  return fixtures;
}
```

### 2.2 — Distribuição nos dias do calendário

Distribui os confrontos uniformemente dentro dos dias de fase regular do split. Cada dia pode ter múltiplas partidas (5 jogos/dia = a liga inteira joga).

**Regras de distribuição:**
- Splits regulares: fases regular (ver abaixo). Cada dia de jogo tem no máximo 5 partidas (metade dos times joga por dia).
- Não agendar em dias de playoffs, torneios ou intervalos.

**Calendário dos Splits (conforme ARCH seção 5.3):**

| Split | Fase Regular | Playoffs | Total dias regulares |
|-------|-------------|----------|---------------------|
| 1     | dias 6-45   | dias 46-55 | 40 dias |
| 2     | dias 71-110 | dias 111-120 | 40 dias |
| 3     | dias 141-200 | dias 201-215 | 60 dias |

Com 45 confrontos e 5 partidas/dia → 9 rodadas por split regular.

### 2.3 — `generateCalendar(splitId): Promise<void>`

```ts
async function generateCalendar(splitId: string): Promise<void> {
  // 1. Busca o split com league e times
  // 2. Busca todos os times da league
  // 3. Gera round robin dos teamIds
  // 4. Define dias de jogo dentro do intervalo [startDay, regularEndDay]
  //    - regularEndDay = split.endDay para splits sem playoffs separados
  //    - Para splits 1 e 2: regularEndDay = startDay + 39 (40 dias regulares)
  //    - Para split 3: regularEndDay = startDay + 59 (60 dias regulares)
  // 5. Distribui confrontos uniformemente nos dias de jogo
  // 6. Cria Match no banco para cada confronto:
  //    { splitId, teamHomeId, teamAwayId, scheduledDay, status: 'scheduled' }
}
```

**Nota sobre playoffs:** Os playoffs (dias 46-55, 111-120, 201-215) usam partidas geradas dinamicamente pelo sistema com base na tabela de classificação. As partidas de playoffs serão criadas quando o split mudar para status `playoffs` (no advance-day). Isso será tratado como extensão futura nesta fase, focando primeiro na fase regular.

### 2.4 — Quando gerar o calendário

O calendário é gerado quando o `advance-day` detecta que o `currentDay` é o `startDay` de um split. Nesse momento:
1. Muda o status do split para `regular`
2. Gera o calendário round robin para a fase regular

---

## Tarefa 3 — advance-day Job (`apps/api/src/jobs/advance-day.job.ts`)

### 3.1 — Worker advance-day

O job mais importante: incrementa o dia da temporada e orquestra todos os eventos.

```ts
import { Worker } from 'bullmq';

// Job data (sem payload necessário — opera na season ativa)
interface AdvanceDayData {}

// Processamento:
async function processAdvanceDay(): Promise<{ newDay: number; events: string[] }> {
  const events: string[] = [];

  // 1. Busca Season ativa
  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new Error('No active season');

  // 2. Incrementa currentDay
  const newDay = season.currentDay + 1;
  await prisma.season.update({
    where: { id: season.id },
    data: { currentDay: newDay },
  });

  // 3. Verifica início de split
  const startingSplit = await prisma.split.findFirst({
    where: {
      league: { seasonId: season.id },
      startDay: newDay,
      status: 'scheduled',
    },
  });
  if (startingSplit) {
    await prisma.split.update({
      where: { id: startingSplit.id },
      data: { status: 'regular' },
    });
    await generateCalendar(startingSplit.id);
    events.push(`Split ${startingSplit.number} started — calendar generated`);
  }

  // 4. Verifica partidas agendadas para o dia
  const matches = await prisma.match.findMany({
    where: {
      scheduledDay: newDay,
      status: 'scheduled',
      split: { league: { seasonId: season.id } },
    },
  });
  if (matches.length > 0) {
    await simulateRoundQueue.add('simulate-round', {
      matchIds: matches.map((m) => m.id),
      day: newDay,
    });
    events.push(`${matches.length} matches queued for simulation`);
  }

  // 5. Verifica transição para playoffs
  //    (quando currentDay ultrapassa o último dia regular de um split)
  //    Lógica: se hoje é o dia seguinte ao fim da fase regular → inicia playoffs
  const playoffTransitions = [
    { splitNumber: 1, regularEndDay: 45, playoffsStartDay: 46 },
    { splitNumber: 2, regularEndDay: 110, playoffsStartDay: 111 },
    { splitNumber: 3, regularEndDay: 200, playoffsStartDay: 201 },
  ];
  for (const pt of playoffTransitions) {
    if (newDay === pt.playoffsStartDay) {
      const split = await prisma.split.findFirst({
        where: {
          league: { seasonId: season.id },
          number: pt.splitNumber,
          status: 'regular',
        },
      });
      if (split) {
        await prisma.split.update({
          where: { id: split.id },
          data: { status: 'playoffs' },
        });
        // TODO (Fase 5+): gerar bracket de playoffs com base na classificação
        events.push(`Split ${pt.splitNumber} transitioned to playoffs`);
      }
    }
  }

  // 6. Verifica fim de split
  const endingSplit = await prisma.split.findFirst({
    where: {
      league: { seasonId: season.id },
      endDay: newDay - 1, // o split terminou ontem
      status: { in: ['regular', 'playoffs'] },
    },
  });
  if (endingSplit) {
    await prisma.split.update({
      where: { id: endingSplit.id },
      data: { status: 'finished' },
    });
    events.push(`Split ${endingSplit.number} finished`);
  }

  // 7. Reset de fatigue entre rodadas (se não há partidas hoje)
  if (matches.length === 0) {
    // Busca todos os jogadores da season ativa e aplica reset parcial
    // Isso é feito in-line (sem job) pois é rápido
    await resetFatigueForAllPlayers(season.id);
    events.push('Fatigue reset applied (rest day)');
  }

  // 8. Verifica fim de temporada (dia 241)
  if (newDay >= 241) {
    await prisma.season.update({
      where: { id: season.id },
      data: { status: 'finished' },
    });
    events.push('Season finished!');
  }

  return { newDay, events };
}
```

### 3.2 — Função auxiliar: `resetFatigueForAllPlayers`

```ts
async function resetFatigueForAllPlayers(seasonId: string): Promise<void> {
  // Busca todos os jogadores dos times da season ativa
  const players = await prisma.player.findMany({
    where: {
      team: { league: { seasonId } },
    },
  });

  // Aplica redução de -2 na fatigue (floor 0)
  for (const player of players) {
    const newFatigue = Math.max(0, player.fatigue - 2);
    if (newFatigue !== player.fatigue) {
      await prisma.player.update({
        where: { id: player.id },
        data: { fatigue: newFatigue },
      });
    }
  }
}
```

**Otimização futura:** Usar `prisma.$executeRaw` com UPDATE em batch em vez de updates individuais.

---

## Tarefa 4 — simulate-round Job (`apps/api/src/jobs/simulate-round.job.ts`)

### 4.1 — Job data

```ts
interface SimulateRoundData {
  matchIds: string[];   // IDs das partidas a simular
  day: number;          // dia atual (para log)
}
```

### 4.2 — Worker simulate-round

```ts
async function processSimulateRound(data: SimulateRoundData): Promise<void> {
  const { matchIds } = data;

  for (const matchId of matchIds) {
    // 1. Busca a Match com teams e players
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        split: true,
        teamHome: { include: { players: { where: { isStarter: true } } } },
        teamAway: { include: { players: { where: { isStarter: true } } } },
      },
    });

    if (!match || match.status !== 'scheduled') continue;

    // 2. Monta TeamSnapshots a partir dos dados do Prisma
    const homeSnapshot = buildTeamSnapshot(match.teamHome);
    const awaySnapshot = buildTeamSnapshot(match.teamAway);

    // 3. Determina formato da série
    //    - Fase regular: MD3 (bestOf: 3)
    //    - Playoffs: MD5 (bestOf: 5)
    const isPlayoffs = match.split.status === 'playoffs';
    const bestOf: 3 | 5 = isPlayoffs ? 5 : 3;

    // 4. Simula a série usando o simulation-engine
    const result = simulateSeries(homeSnapshot, awaySnapshot, bestOf);

    // 5. Persiste resultado na Match
    await prisma.match.update({
      where: { id: matchId },
      data: {
        scoreHome: result.scoreHome,
        scoreAway: result.scoreAway,
        status: 'finished',
      },
    });

    // 6. Persiste highlights (MatchHighlight)
    if (result.highlights.length > 0) {
      await prisma.matchHighlight.createMany({
        data: result.highlights.map((h) => ({
          matchId,
          phase: h.phase,
          text: h.text,
          mvpPlayerId: h.mvpPlayerId ?? null,
        })),
      });
    }

    // 7. Enfileira update-player-states para os dois times
    await updatePlayerStatesQueue.add('update-player-states', {
      matchId,
      winnerId: result.winnerId,
      loserId: result.loserId,
      homeTeamId: match.teamHomeId,
      awayTeamId: match.teamAwayId,
    });
  }
}
```

### 4.3 — `buildTeamSnapshot(team): TeamSnapshot`

Converte dados do Prisma para `TeamSnapshot` do simulation-engine.

```ts
import type { TeamSnapshot, PlayerSnapshot } from '@oesm/simulation-engine';
import type { GameStyle, Position } from '@oesm/shared-types';

function buildTeamSnapshot(team: TeamWithPlayers): TeamSnapshot {
  return {
    id: team.id,
    name: team.name,
    gameStyle: team.gameStyle as GameStyle,
    synergy: team.synergy,
    monthsTogether: team.monthsTogether,
    players: team.players.map((p) => buildPlayerSnapshot(p)),
  };
}

function buildPlayerSnapshot(player: PlayerFromPrisma): PlayerSnapshot {
  return {
    id: player.id,
    nickname: player.nickname,
    position: player.position as Position,
    earlyGame: player.earlyGame,
    midGame: player.midGame,
    lateGame: player.lateGame,
    consistency: player.consistency,
    adaptation: player.adaptation,
    mentality: player.mentality,
    leadership: player.leadership,
    coachability: player.coachability,
    lanExperience: player.lanExperience,
    form: player.form,
    morale: player.morale,
    fatigue: player.fatigue,
    xp: player.xp,
  };
}
```

---

## Tarefa 5 — update-player-states Job (`apps/api/src/jobs/update-player-states.job.ts`)

### 5.1 — Job data

```ts
interface UpdatePlayerStatesData {
  matchId: string;
  winnerId: string;
  loserId: string;
  homeTeamId: string;
  awayTeamId: string;
}
```

### 5.2 — Worker update-player-states

```ts
async function processUpdatePlayerStates(data: UpdatePlayerStatesData): Promise<void> {
  const { matchId, winnerId, loserId, homeTeamId, awayTeamId } = data;

  // Processa os dois times
  for (const teamId of [homeTeamId, awayTeamId]) {
    const won = teamId === winnerId;

    // 1. Busca jogadores titulares do time
    const players = await prisma.player.findMany({
      where: { teamId, isStarter: true },
    });

    // 2. Calcula streak do time (últimas partidas finalizadas)
    const streak = await calculateTeamStreak(teamId);

    // 3. Converte para PlayerSnapshot
    const snapshots = players.map(buildPlayerSnapshot);

    // 4. Calcula updates via simulation-engine
    const updates = updatePlayerStates(snapshots, won, streak);

    // 5. Persiste no banco
    for (const update of updates) {
      const player = players.find((p) => p.id === update.playerId);
      if (!player) continue;

      await prisma.player.update({
        where: { id: update.playerId },
        data: {
          form: clamp(player.form + update.formDelta, 1, 10),
          morale: clamp(player.morale + update.moraleDelta, 1, 10),
          fatigue: clamp(player.fatigue + update.fatigueDelta, 0, 10),
          xp: Math.max(0, player.xp + update.xpGained),
        },
      });
    }
  }
}
```

### 5.3 — `calculateTeamStreak(teamId): Promise<number>`

Calcula a sequência atual de vitórias/derrotas de um time.

```ts
async function calculateTeamStreak(teamId: string): Promise<number> {
  // Busca últimas 10 partidas finalizadas do time, ordenadas pela mais recente
  const recentMatches = await prisma.match.findMany({
    where: {
      status: 'finished',
      OR: [
        { teamHomeId: teamId },
        { teamAwayId: teamId },
      ],
    },
    orderBy: { scheduledDay: 'desc' },
    take: 10,
  });

  let streak = 0;
  for (const match of recentMatches) {
    const isHome = match.teamHomeId === teamId;
    const teamScore = isHome ? (match.scoreHome ?? 0) : (match.scoreAway ?? 0);
    const opponentScore = isHome ? (match.scoreAway ?? 0) : (match.scoreHome ?? 0);
    const won = teamScore > opponentScore;

    if (streak === 0) {
      streak = won ? 1 : -1;
    } else if ((streak > 0 && won) || (streak < 0 && !won)) {
      streak += streak > 0 ? 1 : -1;
    } else {
      break; // streak quebrado
    }
  }

  return streak;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
```

---

## Tarefa 6 — Registro dos Workers (`apps/api/src/jobs/workers.ts`)

Workers rodam in-process (mesmo processo da API).

```ts
import { Worker } from 'bullmq';

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

export function startWorkers(): void {
  const advanceDayWorker = new Worker('advance-day', processAdvanceDay, {
    connection,
    concurrency: 1, // apenas 1 advance-day por vez
  });

  const simulateRoundWorker = new Worker('simulate-round', processSimulateRound, {
    connection,
    concurrency: 1, // simula rodadas sequencialmente
  });

  const updateStatesWorker = new Worker('update-player-states', processUpdatePlayerStates, {
    connection,
    concurrency: 5, // pode processar vários times em paralelo
  });

  // Log de erros
  for (const worker of [advanceDayWorker, simulateRoundWorker, updateStatesWorker]) {
    worker.on('failed', (job, err) => {
      console.error(`Job ${job?.name} failed:`, err.message);
    });
    worker.on('completed', (job) => {
      console.log(`Job ${job.name} completed`);
    });
  }
}
```

---

## Tarefa 7 — Módulo Season API (`apps/api/src/modules/season/`)

### 7.1 — Rotas (`season.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/season/current` | Sim | Dados da temporada ativa (dia, fase, próximos eventos) |
| POST | `/api/season/advance-day` | Sim | Avança o dia manualmente (dispara advance-day job) |

### 7.2 — Service (`season.service.ts`)

**`getCurrentSeason()`**
1. Busca Season ativa com splits e seus status
2. Calcula próximos eventos com base no `currentDay`
3. Retorna:

```ts
{
  id: string;
  year: number;
  currentDay: number;
  status: string;
  splits: {
    number: number;
    status: string;
    startDay: number;
    endDay: number;
  }[];
  currentPhase: string;       // 'setup' | 'split_1_regular' | 'split_1_playoffs' | 'tournament_first_stand' | etc.
  nextEvent: {
    day: number;
    description: string;
  } | null;
  matchesToday: number;       // quantidade de partidas agendadas para hoje
}
```

**`advanceDay()`**
1. Enfileira job `advance-day` na fila BullMQ
2. Aguarda conclusão (via `job.waitUntilFinished()` com timeout de 30s)
3. Retorna resultado do job (novo dia + eventos)

### 7.3 — Determinação de `currentPhase`

Baseado no `currentDay` da season:

```ts
function getCurrentPhase(day: number): string {
  if (day <= 5) return 'setup';
  if (day <= 45) return 'split_1_regular';
  if (day <= 55) return 'split_1_playoffs';
  if (day <= 65) return 'first_stand';
  if (day <= 70) return 'break_1';
  if (day <= 110) return 'split_2_regular';
  if (day <= 120) return 'split_2_playoffs';
  if (day <= 135) return 'msi';
  if (day <= 140) return 'break_2';
  if (day <= 200) return 'split_3_regular';
  if (day <= 215) return 'split_3_playoffs';
  if (day <= 240) return 'worlds';
  return 'season_end';
}
```

---

## Tarefa 8 — Integração no Server Bootstrap

### 8.1 — Atualizar `app.ts`

Adicionar registro das rotas de Season:

```ts
import { seasonRoutes } from './modules/season/season.routes.js';

// Na função buildApp():
app.register(seasonRoutes, { prefix: '/api/season' });
```

### 8.2 — Atualizar `server.ts`

Iniciar workers junto com o servidor:

```ts
import { buildApp } from './app.js';
import { startWorkers } from './jobs/workers.js';

const app = buildApp();

const start = async () => {
  startWorkers();
  const port = Number(process.env.PORT) || 3000;
  await app.listen({ port, host: '0.0.0.0' });
};

start();
```

### 8.3 — Graceful shutdown

Adicionar cleanup dos workers no shutdown:

```ts
import { advanceDayQueue, simulateRoundQueue, updatePlayerStatesQueue } from './jobs/queues.js';

const signals = ['SIGINT', 'SIGTERM'];
for (const signal of signals) {
  process.on(signal, async () => {
    await app.close();
    await advanceDayQueue.close();
    await simulateRoundQueue.close();
    await updatePlayerStatesQueue.close();
    process.exit(0);
  });
}
```

---

## Tarefa 9 — Testes

### 9.1 — Testes unitários

**`generate-calendar.test.ts`**
- Round robin com 10 times gera 45 confrontos
- Round robin com 6 times gera 15 confrontos
- Nenhum time joga contra si mesmo
- Todos os confrontos são únicos
- Todas as partidas estão dentro do intervalo de dias do split
- Cada time joga contra todos os outros exatamente 1 vez

**`advance-day.test.ts`**
- Incrementa currentDay de 1 para 2
- Detecta início de split (dia = startDay) e muda status para 'regular'
- Detecta partidas agendadas e enfileira simulate-round
- Detecta transição para playoffs nos dias corretos
- Detecta fim de temporada (dia 241)
- Reset de fatigue aplicado em dias sem partida
- Erro se não há season ativa

**`simulate-round.test.ts`**
- Simula partidas e persiste scoreHome/scoreAway
- Muda status de 'scheduled' para 'finished'
- Persiste highlights no MatchHighlight
- Usa MD3 para fase regular, MD5 para playoffs
- Enfileira update-player-states para cada partida
- Ignora partidas já finalizadas

**`update-player-states.test.ts`**
- Após vitória: morale sobe, fatigue sobe, xp sobe
- Após derrota: morale desce, fatigue sobe, xp sobe (menor)
- Streak de 3+ vitórias: form sobe para 8-10
- Streak de 3+ derrotas: form cai para 2-4
- Valores respeitam clamp (form 1-10, morale 1-10, fatigue 0-10)

### 9.2 — Teste de integração

**`season.test.ts`**
- GET /api/season/current retorna dados da season ativa
- GET /api/season/current sem season ativa → 404
- POST /api/season/advance-day incrementa dia e retorna resultado
- POST /api/season/advance-day sem auth → 401

### 9.3 — Teste de fluxo completo (E2E simplificado)

**`advance-day-flow.test.ts`**
- Setup: season ativa dia 5, split 1 agendado, 10 times com jogadores
- Avança para dia 6 → split 1 inicia, calendário gerado
- Verifica que Matches foram criadas para o split
- Avança para primeiro dia com partidas → simulate-round processa
- Verifica que partidas ficam com status 'finished' e scores preenchidos
- Verifica que highlights foram criados
- Verifica que jogadores tiveram form/morale/fatigue atualizados

---

## Decisões Técnicas

- **BullMQ (não Agenda, Bee-Queue ou cron simples):** BullMQ é robusto, baseado em Redis (já disponível), suporta job chains, retries, e backoff. Padrão na comunidade Node.js para background jobs.
- **Workers in-process:** Para a fase atual, os workers rodam no mesmo processo da API para simplificar deploy. Em produção, poderiam ser extraídos para processos separados.
- **advance-day manual (não cron):** Na fase atual o avanço de dia é disparado pela API (POST). Cron será adicionado futuramente ou controlado pelo frontend com botão "Avançar Dia".
- **Round robin simples (todos vs todos 1x):** Cada split tem um round robin completo. Com 10 times, são 45 partidas por split. Isso gera ~5 partidas/dia de jogo distribuídas uniformemente.
- **Série MD3 regular / MD5 playoffs:** Conforme ARCH. O `simulateSeries` do simulation-engine já suporta ambos os formatos.
- **`buildTeamSnapshot` / `buildPlayerSnapshot`:** Funções de conversão Prisma → Snapshot isolam o motor de simulação do banco de dados. Estas funções serão extraídas para um shared helper se reutilizadas em outras fases.
- **Playoffs como extensão:** Nesta fase, o advance-day marca a transição para playoffs, mas a geração do bracket de playoffs (top N → semis → final) será implementada como extensão ou na Fase 5 junto com torneios. A prioridade aqui é a fase regular funcionar ponta a ponta.

---

## Variáveis de Ambiente

```env
# Existentes
DATABASE_URL=postgresql://...
PORT=3000
JWT_SECRET=...
JWT_REFRESH_SECRET=...
REDIS_URL=redis://localhost:6379

# Novas (opcionais — BullMQ usa REDIS_URL por padrão)
REDIS_HOST=localhost
REDIS_PORT=6379
```

---

## Ordem de Implementação

1. `npm install bullmq` — instalar dependência
2. `jobs/queues.ts` — definir filas BullMQ
3. `jobs/generate-calendar.ts` — round robin + distribuição nos dias + testes
4. `jobs/advance-day.job.ts` — worker advance-day + testes
5. `jobs/simulate-round.job.ts` — worker simulate-round (com `buildTeamSnapshot`) + testes
6. `jobs/update-player-states.job.ts` — worker update-player-states + testes
7. `jobs/workers.ts` — registro e start dos workers
8. `modules/season/season.service.ts` + `season.routes.ts` — API season
9. `app.ts` + `server.ts` — integração (rotas + workers + graceful shutdown)
10. Testes de integração + fluxo completo (advance-day-flow)
