# Fase 7 — API: Market (Compra, Venda e Dispensa de Jogadores)

**Status:** Concluída
**Objetivo:** Compra e venda de jogadores funcionando via API.
**Critério de conclusão:** Jogador pode comprar, vender e dispensar jogadores. Transferências registradas. Budget atualizado. Sinergia recalculada. Testes automatizados passam.

---

## Estrutura de Arquivos

```
apps/api/src/
├── modules/
│   └── market/
│       ├── market.routes.ts            # NOVO: rotas GET/POST /api/market/*
│       ├── market.service.ts           # NOVO: lógica de negócio (buy, sell, release, list)
│       └── market.schemas.ts           # NOVO: schemas Zod
└── app.ts                              # ATUALIZAR: registrar marketRoutes
```

---

## Pré-requisitos (já implementados)

- **Prisma Models:** `Player` (isFreeAgent, marketValue, teamId), `Team` (budget, coins, synergy, monthsTogether), `Transfer` (playerId, fromTeamId, toTeamId, fee, type)
- **Shared Types:** `TransferType` ('direct' | 'free_agent' | 'loan'), `Position`, `GameStyle`
- **Módulo Team:** `getMyTeam(userId)`, `findUserTeam(userId)` — padrão para encontrar time do user
- **Módulo Player:** `list(query)` com filtro por `isFreeAgent`, `position`, paginação
- **Shared Errors:** `NotFoundError`, `BadRequestError`, `ConflictError`, `ForbiddenError`
- **Auth Middleware:** `authenticate` — todas as rotas protegidas com JWT

---

## Tarefa 1 — Schemas Zod (`apps/api/src/modules/market/market.schemas.ts`)

```ts
import { z } from 'zod';

// --- Query para listar jogadores no mercado ---
export const listMarketPlayersQuerySchema = z.object({
  position: z.enum(['top', 'jungle', 'mid', 'adc', 'support']).optional(),
  minOverall: z.coerce.number().int().min(1).max(100).optional(),
  maxOverall: z.coerce.number().int().min(1).max(100).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListMarketPlayersQuery = z.infer<typeof listMarketPlayersQuerySchema>;

// --- Compra de jogador ---
export const buyPlayerSchema = z.object({
  playerId: z.string().uuid(),
});

export type BuyPlayerInput = z.infer<typeof buyPlayerSchema>;

// --- Colocar jogador à venda ---
export const sellPlayerSchema = z.object({
  playerId: z.string().uuid(),
  askingPrice: z.number().int().min(0),
});

export type SellPlayerInput = z.infer<typeof sellPlayerSchema>;

// --- Dispensar jogador ---
export const releasePlayerSchema = z.object({
  playerId: z.string().uuid(),
});

export type ReleasePlayerInput = z.infer<typeof releasePlayerSchema>;
```

---

## Tarefa 2 — Market Service (`apps/api/src/modules/market/market.service.ts`)

### 2.1 — Helper: `findUserTeam(userId)`

Reutilizar o padrão existente em `team.service.ts`:

```ts
import prisma from '../../shared/prisma.js';
import { NotFoundError, BadRequestError } from '../../shared/errors.js';
import type {
  ListMarketPlayersQuery,
  BuyPlayerInput,
  SellPlayerInput,
  ReleasePlayerInput,
} from './market.schemas.js';

async function findUserTeam(userId: string) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
    include: { players: true },
  });
  if (!team) throw new NotFoundError('You do not have a team');

  return team;
}
```

### 2.2 — Helper: `overall(player)`

Reutilizar o cálculo de overall do `player.service.ts`:

```ts
function overall(p: {
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
}) {
  return Math.round(
    (p.earlyGame + p.midGame + p.lateGame + p.consistency + p.adaptation) / 5,
  );
}
```

### 2.3 — `listMarketPlayers(query): Promise<PaginatedResult>`

Lista jogadores disponíveis para compra: free agents + jogadores de times IA.

```ts
export async function listMarketPlayers(query: ListMarketPlayersQuery) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const where: Prisma.PlayerWhereInput = {
    OR: [
      // Free agents (sem time)
      { isFreeAgent: true, teamId: null },
      // Jogadores de times IA (todos disponíveis para compra)
      {
        isFreeAgent: false,
        team: {
          isAi: true,
          league: { seasonId: season.id },
        },
      },
    ],
  };

  if (query.position) {
    where.position = query.position;
  }
  if (query.maxPrice !== undefined) {
    where.marketValue = { lte: query.maxPrice };
  }

  const [players, total] = await Promise.all([
    prisma.player.findMany({
      where,
      include: {
        team: { select: { id: true, name: true, isAi: true } },
      },
      orderBy: { marketValue: 'asc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.player.count({ where }),
  ]);

  let result = players.map((p) => ({
    ...p,
    overall: overall(p),
    // Free agents não têm taxa de transferência
    transferFee: p.isFreeAgent ? 0 : p.marketValue,
  }));

  // Filtro de overall aplicado em memória (campo calculado)
  if (query.minOverall) {
    result = result.filter((p) => p.overall >= query.minOverall!);
  }
  if (query.maxOverall) {
    result = result.filter((p) => p.overall <= query.maxOverall!);
  }

  return {
    data: result,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
```

### 2.4 — `buyPlayer(userId, input): Promise<Transfer>`

Compra um jogador (free agent ou de time IA).

```ts
export async function buyPlayer(userId: string, input: BuyPlayerInput) {
  const userTeam = await findUserTeam(userId);

  // 1. Buscar jogador
  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
    include: { team: true },
  });
  if (!player) throw new NotFoundError('Player not found');

  // 2. Validar que jogador não pertence ao time do user
  if (player.teamId === userTeam.id) {
    throw new BadRequestError('Player already belongs to your team');
  }

  // 3. Validar que jogador está disponível
  if (!player.isFreeAgent && (!player.team || !player.team.isAi)) {
    throw new BadRequestError('Player is not available for transfer');
  }

  // 4. Determinar tipo de transferência e taxa
  const isFreeAgent = player.isFreeAgent && player.teamId === null;
  const fee = isFreeAgent ? 0 : player.marketValue;
  const type = isFreeAgent ? 'free_agent' : 'direct';

  // 5. Validar budget
  if (userTeam.budget < fee) {
    throw new BadRequestError(
      `Insufficient budget. Need ${fee}, have ${userTeam.budget}`,
    );
  }

  // 6. Executar transferência em transação
  const transfer = await prisma.$transaction(async (tx) => {
    // 6a. Deduzir budget do comprador
    await tx.team.update({
      where: { id: userTeam.id },
      data: { budget: { decrement: fee } },
    });

    // 6b. Creditar ao time vendedor (se não free agent)
    if (!isFreeAgent && player.teamId) {
      await tx.team.update({
        where: { id: player.teamId },
        data: { budget: { increment: fee } },
      });
    }

    // 6c. Mover jogador para o time do user
    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: userTeam.id,
        isFreeAgent: false,
        isStarter: false, // entra como reserva — user define escalação manualmente
      },
    });

    // 6d. Criar registro de Transfer
    const transfer = await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: player.teamId, // null se free agent
        toTeamId: userTeam.id,
        fee,
        type,
      },
    });

    // 6e. Atualizar sinergia do time (reset parcial)
    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 2), // -2 ao contratar
        monthsTogether: 0, // reseta tempo junto para o novo jogador
      },
    });

    return transfer;
  });

  return {
    transfer,
    player: await prisma.player.findUnique({
      where: { id: player.id },
      include: { team: { select: { id: true, name: true } } },
    }),
    remainingBudget: userTeam.budget - fee,
  };
}
```

### 2.5 — `sellPlayer(userId, input): Promise<Transfer>`

Coloca um jogador do user à venda. Times IA compram automaticamente se o preço for razoável.

**Decisão de design:** No MVP, a venda é instantânea — o sistema (IA) compra o jogador imediatamente se o askingPrice for razoável (≤ 1.5x marketValue). Isso simplifica o fluxo e evita um sistema de ofertas assíncrono.

```ts
export async function sellPlayer(userId: string, input: SellPlayerInput) {
  const userTeam = await findUserTeam(userId);

  // 1. Buscar jogador
  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
  });
  if (!player) throw new NotFoundError('Player not found');

  // 2. Validar que jogador pertence ao time do user
  if (player.teamId !== userTeam.id) {
    throw new BadRequestError('Player does not belong to your team');
  }

  // 3. Validar elenco mínimo: user precisa de pelo menos 5 jogadores
  const teamPlayerCount = userTeam.players.length;
  if (teamPlayerCount <= 5) {
    throw new BadRequestError(
      'Cannot sell: you need at least 5 players in your roster',
    );
  }

  // 4. Validar que não ficaria sem jogador em uma posição (se for starter)
  if (player.isStarter) {
    const startersInPosition = userTeam.players.filter(
      (p) => p.position === player.position && p.isStarter && p.id !== player.id,
    );
    if (startersInPosition.length === 0) {
      // Verifica se existe substituto na mesma posição
      const subInPosition = userTeam.players.find(
        (p) => p.position === player.position && !p.isStarter,
      );
      if (!subInPosition) {
        throw new BadRequestError(
          `Cannot sell: no replacement for position ${player.position}`,
        );
      }
    }
  }

  // 5. Encontrar time IA comprador
  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new NotFoundError('No active season');

  // Preço máximo aceito pela IA: 1.5x marketValue
  const maxAcceptablePrice = Math.round(player.marketValue * 1.5);
  const finalPrice = Math.min(input.askingPrice, maxAcceptablePrice);

  // Time IA com budget suficiente e que precisa da posição (prioriza por budget)
  const buyerTeam = await prisma.team.findFirst({
    where: {
      isAi: true,
      league: { seasonId: season.id },
      budget: { gte: finalPrice },
      // Exclui times internacionais (gerados para torneios)
      tournamentEntries: { none: {} },
    },
    orderBy: { budget: 'desc' },
  });

  if (!buyerTeam) {
    throw new BadRequestError(
      'No AI team can afford this player right now. Try a lower price or release instead.',
    );
  }

  // 6. Executar venda em transação
  const transfer = await prisma.$transaction(async (tx) => {
    // 6a. Creditar ao user
    await tx.team.update({
      where: { id: userTeam.id },
      data: { budget: { increment: finalPrice } },
    });

    // 6b. Deduzir do time IA comprador
    await tx.team.update({
      where: { id: buyerTeam.id },
      data: { budget: { decrement: finalPrice } },
    });

    // 6c. Mover jogador para o time IA
    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: buyerTeam.id,
        isStarter: false,
      },
    });

    // 6d. Criar Transfer
    const transfer = await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: userTeam.id,
        toTeamId: buyerTeam.id,
        fee: finalPrice,
        type: 'direct',
      },
    });

    // 6e. Atualizar sinergia do time do user (perda parcial)
    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 1), // -1 ao vender
      },
    });

    // 6f. Se o jogador vendido era starter, promover substituto
    if (player.isStarter) {
      const sub = await tx.player.findFirst({
        where: {
          teamId: userTeam.id,
          position: player.position,
          isStarter: false,
        },
      });
      if (sub) {
        await tx.player.update({
          where: { id: sub.id },
          data: { isStarter: true },
        });
      }
    }

    return transfer;
  });

  return {
    transfer,
    soldTo: buyerTeam.name,
    finalPrice,
    newBudget: userTeam.budget + finalPrice,
  };
}
```

### 2.6 — `releasePlayer(userId, input): Promise<void>`

Dispensa um jogador sem taxa — jogador vira free agent.

```ts
export async function releasePlayer(userId: string, input: ReleasePlayerInput) {
  const userTeam = await findUserTeam(userId);

  // 1. Buscar jogador
  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
  });
  if (!player) throw new NotFoundError('Player not found');

  // 2. Validar que jogador pertence ao time do user
  if (player.teamId !== userTeam.id) {
    throw new BadRequestError('Player does not belong to your team');
  }

  // 3. Validar elenco mínimo
  const teamPlayerCount = userTeam.players.length;
  if (teamPlayerCount <= 5) {
    throw new BadRequestError(
      'Cannot release: you need at least 5 players in your roster',
    );
  }

  // 4. Validar posição (mesma lógica do sell)
  if (player.isStarter) {
    const subInPosition = userTeam.players.find(
      (p) => p.position === player.position && !p.isStarter && p.id !== player.id,
    );
    if (!subInPosition) {
      throw new BadRequestError(
        `Cannot release: no replacement for position ${player.position}`,
      );
    }
  }

  // 5. Executar dispensa em transação
  await prisma.$transaction(async (tx) => {
    // 5a. Tornar jogador free agent
    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: null,
        isFreeAgent: true,
        isStarter: false,
      },
    });

    // 5b. Criar Transfer (sem taxa)
    await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: userTeam.id,
        toTeamId: userTeam.id, // registra o time que dispensou
        fee: 0,
        type: 'free_agent',
      },
    });

    // 5c. Atualizar sinergia
    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 1),
      },
    });

    // 5d. Promover substituto se era starter
    if (player.isStarter) {
      const sub = await tx.player.findFirst({
        where: {
          teamId: userTeam.id,
          position: player.position,
          isStarter: false,
        },
      });
      if (sub) {
        await tx.player.update({
          where: { id: sub.id },
          data: { isStarter: true },
        });
      }
    }
  });

  return { released: true, playerNickname: player.nickname };
}
```

### 2.7 — `getTransferHistory(userId): Promise<Transfer[]>`

Retorna o histórico de transferências do time do user na temporada atual.

```ts
export async function getTransferHistory(userId: string) {
  const userTeam = await findUserTeam(userId);

  const transfers = await prisma.transfer.findMany({
    where: {
      OR: [
        { fromTeamId: userTeam.id },
        { toTeamId: userTeam.id },
      ],
    },
    include: {
      player: { select: { id: true, nickname: true, position: true } },
      fromTeam: { select: { id: true, name: true } },
      toTeam: { select: { id: true, name: true } },
    },
    orderBy: { completedAt: 'desc' },
  });

  return transfers.map((t) => ({
    ...t,
    direction: t.toTeamId === userTeam.id ? 'in' : 'out',
  }));
}
```

---

## Tarefa 3 — Market Routes (`apps/api/src/modules/market/market.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/market/players` | Sim | Lista jogadores disponíveis (free agents + IA) |
| POST | `/api/market/buy` | Sim | Compra jogador |
| POST | `/api/market/sell` | Sim | Vende jogador a time IA |
| POST | `/api/market/release` | Sim | Dispensa jogador (vira free agent) |
| GET | `/api/market/history` | Sim | Histórico de transferências do time |

```ts
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import {
  listMarketPlayersQuerySchema,
  buyPlayerSchema,
  sellPlayerSchema,
  releasePlayerSchema,
} from './market.schemas.js';
import * as marketService from './market.service.js';

export async function marketRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  // Lista jogadores disponíveis no mercado
  app.get('/players', async (request) => {
    const query = listMarketPlayersQuerySchema.parse(request.query);
    return marketService.listMarketPlayers(query);
  });

  // Compra jogador
  app.post('/buy', async (request, reply) => {
    const { userId } = request.user as { userId: string };
    const body = buyPlayerSchema.parse(request.body);
    const result = await marketService.buyPlayer(userId, body);
    return reply.status(201).send(result);
  });

  // Vende jogador a time IA
  app.post('/sell', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = sellPlayerSchema.parse(request.body);
    return marketService.sellPlayer(userId, body);
  });

  // Dispensa jogador (free agent)
  app.post('/release', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = releasePlayerSchema.parse(request.body);
    return marketService.releasePlayer(userId, body);
  });

  // Histórico de transferências
  app.get('/history', async (request) => {
    const { userId } = request.user as { userId: string };
    return marketService.getTransferHistory(userId);
  });
}
```

---

## Tarefa 4 — Registrar no Server Bootstrap

### 4.1 — Atualizar `app.ts`

```ts
import { marketRoutes } from './modules/market/market.routes.js';

// Na função buildApp():
app.register(marketRoutes, { prefix: '/api/market' });
```

---

## Tarefa 5 — Testes

### 5.1 — Testes unitários do service

**`market.test.ts`**

**Listagem:**
- GET /api/market/players retorna free agents disponíveis
- GET /api/market/players retorna jogadores de times IA (disponíveis para compra)
- GET /api/market/players NÃO retorna jogadores de times de user
- GET /api/market/players NÃO retorna jogadores de times internacionais (torneio)
- Filtro por position funciona (ex: `?position=mid`)
- Filtro por maxPrice funciona (ex: `?maxPrice=150000`)
- Filtro por minOverall/maxOverall funciona
- Paginação funciona (page, limit, total, totalPages)
- Sem season ativa retorna 404

**Compra (buy):**
- Compra de free agent: fee = 0, jogador movido para o time, Transfer criado com type 'free_agent'
- Compra de jogador de time IA: fee = marketValue, budget deduzido, budget do vendedor creditado
- Jogador comprado entra como isStarter: false (reserva)
- Budget insuficiente retorna 400
- Jogador inexistente retorna 404
- Jogador do próprio time retorna 400
- Jogador de time de outro user retorna 400 ('not available')
- Sinergia do time diminui em 2 após compra
- Transfer.fromTeamId é null para free agent
- Transfer.fromTeamId é o teamId do vendedor para compra direta

**Venda (sell):**
- Venda com askingPrice <= marketValue * 1.5: preço aceito integralmente
- Venda com askingPrice > marketValue * 1.5: preço limitado a 1.5x
- Budget do user creditado com o finalPrice
- Budget do time IA comprador deduzido
- Jogador movido para o time IA comprador
- Transfer criado com type 'direct' e fee correto
- Não pode vender se elenco teria menos de 5 jogadores (retorna 400)
- Não pode vender starter sem substituto na posição (retorna 400)
- Pode vender starter se existe substituto (substituto promovido)
- Jogador de outro time retorna 400
- Sinergia do time diminui em 1 após venda
- Nenhum time IA com budget suficiente retorna 400

**Dispensa (release):**
- Jogador dispensado vira free agent (isFreeAgent: true, teamId: null)
- Transfer criado com fee: 0, type: 'free_agent'
- Não pode dispensar se elenco teria menos de 5 jogadores
- Não pode dispensar starter sem substituto na posição
- Substituto promovido se starter dispensado
- Jogador de outro time retorna 400
- Sinergia diminui em 1

**Histórico:**
- Retorna transferências do time do user (compras e vendas)
- Cada transfer tem direction 'in' ou 'out'
- Ordenado por completedAt desc

### 5.2 — Testes de integração (rotas HTTP)

**`market.routes.test.ts`**

- GET /api/market/players → 200 com lista paginada
- GET /api/market/players?position=mid → 200 com apenas mids
- GET /api/market/players?maxPrice=100000 → 200 com jogadores baratos
- POST /api/market/buy → 201 com transfer criado
- POST /api/market/buy com budget insuficiente → 400
- POST /api/market/buy com playerId inválido → 400 (validação Zod)
- POST /api/market/sell → 200 com venda processada
- POST /api/market/sell com elenco mínimo → 400
- POST /api/market/release → 200 com jogador dispensado
- POST /api/market/release com elenco mínimo → 400
- GET /api/market/history → 200 com histórico
- Todas as rotas sem auth → 401

### 5.3 — Teste de fluxo completo

**`market-flow.test.ts`**

Setup: season ativa, user com time (5 starters + 1 sub), 9 times IA, alguns free agents.

1. Listar mercado → vê free agents e jogadores IA
2. Comprar free agent → budget inalterado, jogador no elenco como reserva
3. Comprar jogador de time IA → budget deduzido, jogador no elenco
4. Vender jogador (sub) → budget creditado, jogador agora em time IA
5. Tentar vender com elenco mínimo (5 jogadores) → erro 400
6. Dispensar jogador (sub) → jogador vira free agent, aparece no mercado
7. Verificar histórico → 4 transferências registradas (2 compras + 1 venda + 1 dispensa)
8. Verificar sinergia do time → reduzida pelas operações

---

## Decisões Técnicas

- **Venda instantânea (sem sistema de ofertas):** No MVP, quando o user coloca um jogador à venda, um time IA compra imediatamente se o preço for razoável (≤ 1.5x marketValue). Isso elimina a necessidade de um sistema de ofertas assíncrono, matchmaking de comprador, e filas de processamento. Simplifica enormemente o fluxo sem perder a mecânica central.
- **Mercado sempre aberto:** Conforme GDD seção 5, não há janelas de transferência bloqueantes. O mercado funciona a qualquer momento. Janelas entre splits podem dar bônus em fases futuras, mas não bloqueiam.
- **Free agents sem taxa:** Conforme GDD, contratar free agent não tem custo de transferência. Apenas jogadores de times IA têm fee = marketValue.
- **Jogador entra como reserva:** Ao comprar, o jogador entra com isStarter: false. O user precisa atualizar a escalação via PATCH /teams/mine/lineup (já implementado na Fase 3). Isso dá controle ao user e evita conflitos de posição automáticos.
- **Elenco mínimo de 5:** O user precisa sempre ter pelo menos 5 jogadores (1 por posição) para garantir que a simulação funcione. Não é possível vender/dispensar abaixo desse limite.
- **Sinergia decresce em operações de mercado:** Contratar (-2) e vender/dispensar (-1) reduzem a sinergia do time, conforme GDD. A sinergia se reconstrói naturalmente ao longo das partidas (já implementado no update-player-states da Fase 4).
- **Times internacionais excluídos do mercado:** Times gerados para torneios (com tournamentEntries) não participam do mercado. Apenas os 9 times IA do CBLOL participam.
- **Filtro de times IA compradores:** Na venda, o sistema busca um time IA da liga atual com budget suficiente, excluindo times internacionais. Se nenhum time pode comprar, retorna erro sugerindo baixar o preço ou dispensar.
- **Transfer model para release:** Mesmo na dispensa (release), um registro Transfer é criado para manter o histórico completo. O `toTeamId` é o próprio time do user (indicando que ele dispensou), e o `type` é 'free_agent'.

---

## Variáveis de Ambiente

Nenhuma nova variável necessária. O módulo Market usa apenas Prisma (PostgreSQL) já configurado.

---

## Ordem de Implementação

1. `modules/market/market.schemas.ts` — schemas Zod (sem dependência)
2. `modules/market/market.service.ts` — lógica de negócio completa
3. `modules/market/market.routes.ts` — rotas HTTP
4. `app.ts` — registrar `marketRoutes` com prefix `/api/market`
5. Testes unitários do service (`market.test.ts`)
6. Testes de integração das rotas (`market.routes.test.ts`)
7. Teste de fluxo completo (`market-flow.test.ts`)
