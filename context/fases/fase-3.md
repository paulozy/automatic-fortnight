# Fase 3 — API: Auth, Team, Player, League

**Status:** Concluída
**Objetivo:** Usuário consegue criar conta, ver elenco e tabela de classificação.
**Critério de conclusão:** Rotas funcionais testadas com Supertest.

---

## Estrutura de Arquivos

```
apps/api/src/
├── server.ts                          # Bootstrap Fastify (refatorado)
├── shared/
│   ├── prisma.ts                      # Singleton PrismaClient
│   ├── errors.ts                      # Classes de erro HTTP padronizadas
│   ├── auth.middleware.ts             # Middleware JWT (valida access token)
│   └── validation.ts                  # Schemas Zod reutilizáveis
├── modules/
│   ├── auth/
│   │   ├── auth.routes.ts             # Registro de rotas /auth/*
│   │   ├── auth.service.ts            # Lógica de negócio (register, login, refresh, logout)
│   │   └── auth.schemas.ts            # Schemas de validação Zod (request/response)
│   ├── team/
│   │   ├── team.routes.ts             # Registro de rotas /teams/*
│   │   ├── team.service.ts            # Lógica de negócio
│   │   └── team.schemas.ts            # Schemas de validação Zod
│   ├── player/
│   │   ├── player.routes.ts           # Registro de rotas /players/*
│   │   ├── player.service.ts          # Lógica de negócio
│   │   └── player.schemas.ts          # Schemas de validação Zod
│   └── league/
│       ├── league.routes.ts           # Registro de rotas /leagues/* e /splits/*
│       ├── league.service.ts          # Lógica de negócio
│       └── league.schemas.ts          # Schemas de validação Zod
└── plugins/
    └── jwt.ts                         # Plugin Fastify para JWT (registra decorators)
```

---

## Dependências a Instalar

```bash
# Runtime
npm install --workspace=apps/api @fastify/jwt ioredis zod

# Dev
npm install --workspace=apps/api -D supertest @types/supertest
```

**Justificativas:**
- `@fastify/jwt` — integração nativa com Fastify para sign/verify JWT (substitui jsonwebtoken manual)
- `ioredis` — cliente Redis para armazenar refresh tokens com TTL
- `zod` — validação de request bodies/params/querystrings
- `supertest` — testes de integração das rotas HTTP
- `bcrypt` — já instalado (usado no hash de password)

**Infraestrutura necessária:**
- Redis rodando (adicionar ao `docker-compose.yml` existente)

---

## Tarefa 1 — Shared (`apps/api/src/shared/`)

### 1.1 — `prisma.ts` — Singleton PrismaClient

```ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export default prisma;
```

Singleton simples. Em testes, será mockado ou apontará para banco de teste.

### 1.2 — `errors.ts` — Classes de erro HTTP

```ts
class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, message, 'NOT_FOUND');
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, message, 'UNAUTHORIZED');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(403, message, 'FORBIDDEN');
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Bad request') {
    super(400, message, 'BAD_REQUEST');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Conflict') {
    super(409, message, 'CONFLICT');
  }
}
```

**Error handler global** registrado no Fastify:

```ts
app.setErrorHandler((error, request, reply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: error.code,
      message: error.message,
    });
  }
  // Erros de validação Zod
  if (error.name === 'ZodError') {
    return reply.status(400).send({
      error: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      details: error.issues,
    });
  }
  // Erro inesperado
  request.log.error(error);
  return reply.status(500).send({
    error: 'INTERNAL_ERROR',
    message: 'Internal server error',
  });
});
```

### 1.3 — `auth.middleware.ts` — Middleware JWT

```ts
// Decorator do Fastify via @fastify/jwt
// Adiciona request.user com { userId: string } após verificação

async function authenticate(request, reply) {
  try {
    await request.jwtVerify(); // verifica header Authorization: Bearer <token>
  } catch (err) {
    throw new UnauthorizedError('Invalid or expired token');
  }
}
```

Registrado como decorator `app.decorate('authenticate', authenticate)` para uso via `{ preHandler: [app.authenticate] }` nas rotas protegidas.

---

## Tarefa 2 — Plugin JWT (`apps/api/src/plugins/jwt.ts`)

Configuração do `@fastify/jwt`:

```ts
import fjwt from '@fastify/jwt';

async function jwtPlugin(app) {
  app.register(fjwt, {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-prod',
    sign: { expiresIn: '15m' },     // access token: 15 minutos
  });
}
```

**Refresh token** será gerado manualmente (UUID v4 ou JWT com secret diferente e expiração 30d), armazenado no Redis.

---

## Tarefa 3 — Redis (`docker-compose.yml` + conexão)

### 3.1 — Adicionar Redis ao docker-compose.yml

```yaml
redis:
  image: redis:7-alpine
  ports:
    - '6379:6379'
  volumes:
    - redis_data:/data
```

### 3.2 — Conexão Redis (`apps/api/src/shared/redis.ts`)

```ts
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
export default redis;
```

---

## Tarefa 4 — Módulo Auth (`apps/api/src/modules/auth/`)

### 4.1 — Schemas (`auth.schemas.ts`)

```ts
// Register
{ email: string (email), username: string (3-20 chars), password: string (6+ chars) }

// Login
{ email: string, password: string }

// Refresh
{ refreshToken: string }
```

### 4.2 — Rotas (`auth.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| POST | `/auth/register` | Não | Cria usuário |
| POST | `/auth/login` | Não | Retorna tokens |
| POST | `/auth/refresh` | Não | Renova access token |
| POST | `/auth/logout` | Sim | Invalida refresh token |

### 4.3 — Service (`auth.service.ts`)

**`register(email, username, password)`**
1. Verifica se email ou username já existem → `ConflictError`
2. Hash da password com bcrypt (salt rounds: 10)
3. Cria User no banco
4. Gera token pair (access + refresh)
5. Armazena refresh token no Redis: chave `refresh:<userId>:<tokenId>`, TTL 30 dias
6. Retorna `{ user: { id, email, username }, accessToken, refreshToken }`

**`login(email, password)`**
1. Busca User por email → `UnauthorizedError` se não existe
2. Compara password com hash via bcrypt → `UnauthorizedError` se inválido
3. Gera token pair
4. Armazena refresh token no Redis
5. Retorna `{ user: { id, email, username, prestigeLevel, prestigeXp }, accessToken, refreshToken }`

**`refresh(refreshToken)`**
1. Decodifica o refresh token para extrair userId e tokenId
2. Verifica no Redis se `refresh:<userId>:<tokenId>` existe → `UnauthorizedError` se não
3. Remove o refresh token antigo do Redis (rotação)
4. Gera novo token pair
5. Armazena novo refresh token no Redis
6. Retorna `{ accessToken, refreshToken }`

**`logout(userId, refreshToken)`**
1. Decodifica o refresh token para extrair tokenId
2. Remove `refresh:<userId>:<tokenId>` do Redis
3. Retorna `{ success: true }`

### 4.4 — Formato dos tokens

**Access Token (JWT):**
```json
{
  "userId": "uuid",
  "iat": 1234567890,
  "exp": 1234568790
}
```
Expiração: 15 minutos. Enviado via header `Authorization: Bearer <token>`.

**Refresh Token (JWT com secret separado):**
```json
{
  "userId": "uuid",
  "tokenId": "uuid-v4",
  "type": "refresh"
}
```
Expiração: 30 dias. Armazenado no Redis com TTL correspondente. Rotação a cada uso (o antigo é invalidado).

---

## Tarefa 5 — Módulo Team (`apps/api/src/modules/team/`)

### 5.1 — Schemas (`team.schemas.ts`)

```ts
// PATCH /teams/mine/style
{ gameStyle: 'aggressive' | 'balanced' | 'teamfight' | 'splitpush' }

// PATCH /teams/mine/lineup
{ starters: string[] (5 player IDs), subs: string[] (0+ player IDs) }

// GET /teams/:id params
{ id: string (uuid) }
```

### 5.2 — Rotas (`team.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/teams/mine` | Sim | Time do usuário autenticado |
| PATCH | `/teams/mine/style` | Sim | Atualiza gameStyle |
| PATCH | `/teams/mine/lineup` | Sim | Define titulares e reservas |
| GET | `/teams/:id` | Sim | Dados públicos de qualquer time |
| GET | `/teams/:id/players` | Sim | Elenco completo com atributos |

### 5.3 — Service (`team.service.ts`)

**`getMyTeam(userId)`**
1. Busca Team onde `userId = userId` na Season ativa
2. Inclui players (titulares e reservas), budget, coins, gameStyle, synergy
3. `NotFoundError` se usuário não tem time

**`updateStyle(userId, gameStyle)`**
1. Busca time do usuário → `NotFoundError`
2. Atualiza `gameStyle`
3. Retorna time atualizado

**`updateLineup(userId, starters, subs)`**
1. Busca time do usuário → `NotFoundError`
2. Valida que `starters` tem exatamente 5 jogadores
3. Valida que todos os IDs pertencem ao time do usuário
4. Valida que as 5 posições estão cobertas (top, jungle, mid, adc, support)
5. Valida que `subs` são jogadores do time não presentes em `starters`
6. Atualiza campo `isStarter` (ou equivalente) nos Players
7. Retorna elenco atualizado

**`getTeamById(teamId)`**
1. Busca Team por ID com dados públicos (name, gameStyle, league, win/loss record)
2. `NotFoundError` se não existe

**`getTeamPlayers(teamId)`**
1. Busca Players do time com todos os atributos
2. `NotFoundError` se time não existe

### 5.4 — Nota sobre lineup (titulares/reservas)

O schema Prisma atual não tem campo `isStarter` no Player. **Opções:**

**Opção A — Adicionar campo `isStarter: Boolean @default(true)` no model Player**
- Simples e direto
- Migration necessária

**Opção B — Criar model `Lineup` separado**
- Mais flexível para histórico, mas over-engineering nesta fase

**Recomendação:** Opção A — campo `isStarter` no Player. Simplicidade.

---

## Tarefa 6 — Módulo Player (`apps/api/src/modules/player/`)

### 6.1 — Rotas (`player.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/players` | Sim | Lista jogadores com filtros |
| GET | `/players/:id` | Sim | Detalhes de um jogador |

### 6.2 — Service (`player.service.ts`)

**`listPlayers(filters)`**
- Filtros: `teamId?`, `position?`, `leagueId?`, `isFreeAgent?`
- Paginação: `page`, `limit` (default 20, max 50)
- Retorna jogadores com atributos técnicos, mentais e estado flutuante
- Ordenação por `marketValue` (default) ou `name`

**`getPlayerById(playerId)`**
- Retorna todos os atributos + info do time atual
- `NotFoundError` se não existe

### 6.3 — Dados retornados por jogador

```ts
{
  id, nickname, realName, nationality, position, secondaryPosition, age, potential,
  // Técnicos
  earlyGame, midGame, lateGame, consistency, adaptation,
  // Mentais
  mentality, leadership, coachability, lanExperience,
  // Estado
  form, morale, fatigue, xp,
  // Mercado
  marketValue, contractEndsSplit, isFreeAgent,
  // Relação
  team: { id, name } | null
}
```

---

## Tarefa 7 — Módulo League (`apps/api/src/modules/league/`)

### 7.1 — Rotas (`league.routes.ts`)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/leagues` | Sim | Lista ligas da season ativa |
| GET | `/leagues/:id` | Sim | Detalhes (times, splits, status) |
| GET | `/leagues/:id/table` | Sim | Tabela de classificação do split atual |
| GET | `/leagues/:id/calendar` | Sim | Calendário de rodadas |
| GET | `/splits/:id/matches` | Sim | Partidas de um split com resultados |

### 7.2 — Service (`league.service.ts`)

**`listLeagues()`**
1. Busca ligas da Season ativa
2. Inclui: region (name, tier), contagem de times, split atual
3. Retorna array de leagues

**`getLeagueById(leagueId)`**
1. Busca League com: region, splits, teams (name, gameStyle)
2. `NotFoundError` se não existe

**`getLeagueTable(leagueId)`**
1. Identifica o split atual (status = 'regular' ou 'playoffs') da league
2. Agrega resultados de todas as Match do split onde `status = 'finished'`
3. Calcula por time: wins, losses, winRate, seriesWins, seriesLosses
4. Ordena: wins desc → winRate desc
5. Retorna tabela de classificação:

```ts
{
  splitId: string,
  splitNumber: number,
  standings: [
    {
      position: number,
      team: { id, name, gameStyle },
      wins: number,
      losses: number,
      winRate: number,
      streak: number  // positivo = vitórias seguidas, negativo = derrotas
    }
  ]
}
```

**`getLeagueCalendar(leagueId)`**
1. Busca todos os Splits da league
2. Para cada split, agrupa Match por `scheduledDay`
3. Retorna calendário:

```ts
{
  splits: [
    {
      id, number, status, startDay, endDay,
      rounds: [
        {
          day: number,
          matches: [
            {
              id, teamHome: { id, name }, teamAway: { id, name },
              scoreHome, scoreAway, status
            }
          ]
        }
      ]
    }
  ]
}
```

**`getSplitMatches(splitId)`**
1. Busca Match do split com times e highlights
2. Ordena por `scheduledDay`
3. Inclui highlights (phase, text, mvpPlayer nickname)

---

## Tarefa 8 — Refatoração do Server Bootstrap (`server.ts`)

### 8.1 — Estrutura do bootstrap

```ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwtPlugin from './plugins/jwt';
import { errorHandler } from './shared/errors';
import authRoutes from './modules/auth/auth.routes';
import teamRoutes from './modules/team/team.routes';
import playerRoutes from './modules/player/player.routes';
import leagueRoutes from './modules/league/league.routes';

const app = Fastify({ logger: true });

// Plugins
app.register(cors, { origin: true });
app.register(jwtPlugin);

// Error handler
app.setErrorHandler(errorHandler);

// Health check
app.get('/health', async () => ({ status: 'ok' }));

// Módulos
app.register(authRoutes, { prefix: '/auth' });
app.register(teamRoutes, { prefix: '/teams' });
app.register(playerRoutes, { prefix: '/players' });
app.register(leagueRoutes);  // registra /leagues/* e /splits/*

// Start
const start = async () => {
  const port = Number(process.env.PORT) || 3000;
  await app.listen({ port, host: '0.0.0.0' });
};

start();
```

### 8.2 — Graceful shutdown

```ts
const signals = ['SIGINT', 'SIGTERM'];
for (const signal of signals) {
  process.on(signal, async () => {
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
  });
}
```

---

## Tarefa 9 — Migration Prisma

Adicionar campo ao model Player:

```prisma
isStarter  Boolean  @default(true)
```

Gerar migration: `npm run db:migrate --workspace=apps/api`

---

## Tarefa 10 — Testes de Integração

### 10.1 — Setup de testes

- Arquivo `apps/api/tests/setup.ts` com helper para criar instância Fastify de teste
- Banco de teste separado (variável `DATABASE_URL` de teste ou SQLite para velocidade)
- Cada suite limpa o banco antes de rodar (truncate tables)

### 10.2 — Suíte de testes

**`auth.test.ts`**
- POST /auth/register → 201 com tokens
- POST /auth/register email duplicado → 409
- POST /auth/register username duplicado → 409
- POST /auth/register body inválido (email mal formatado, password curta) → 400
- POST /auth/login credenciais válidas → 200 com tokens
- POST /auth/login email inexistente → 401
- POST /auth/login password errada → 401
- POST /auth/refresh com token válido → 200 com novos tokens
- POST /auth/refresh com token inválido → 401
- POST /auth/refresh com token já usado (rotação) → 401
- POST /auth/logout → 200, refresh token invalidado
- Rotas protegidas sem token → 401
- Rotas protegidas com token expirado → 401

**`team.test.ts`**
- GET /teams/mine → 200 com time do usuário
- GET /teams/mine sem time → 404
- PATCH /teams/mine/style com estilo válido → 200
- PATCH /teams/mine/style com estilo inválido → 400
- PATCH /teams/mine/lineup com 5 titulares válidos → 200
- PATCH /teams/mine/lineup com < 5 titulares → 400
- PATCH /teams/mine/lineup com posições duplicadas → 400
- PATCH /teams/mine/lineup com jogador de outro time → 400
- GET /teams/:id → 200
- GET /teams/:id inexistente → 404
- GET /teams/:id/players → 200 com lista de jogadores

**`player.test.ts`**
- GET /players → 200 com lista paginada
- GET /players?teamId=x → filtra por time
- GET /players?position=mid → filtra por posição
- GET /players/:id → 200 com detalhes
- GET /players/:id inexistente → 404

**`league.test.ts`**
- GET /leagues → 200 com ligas da season ativa
- GET /leagues/:id → 200 com detalhes
- GET /leagues/:id inexistente → 404
- GET /leagues/:id/table → 200 com standings (vazio se nenhuma partida jogada)
- GET /leagues/:id/calendar → 200 com rounds e matches
- GET /splits/:id/matches → 200 com partidas

---

## Decisões Técnicas

- **@fastify/jwt** (não jsonwebtoken manual): integração nativa com decorators do Fastify, menos boilerplate
- **ioredis** (não redis): API mais rica, melhor suporte a pipelines e Lua scripts
- **Zod** para validação: type-safe, integra bem com TypeScript, schemas reutilizáveis
- **Refresh token rotation**: cada uso do refresh token invalida o antigo e gera um novo — protege contra token theft
- **Módulos como plugins Fastify**: cada módulo é um plugin registrado com prefix, encapsulamento natural
- **Supertest** para testes: padrão de facto para testes HTTP em Node.js
- **Campo `isStarter` no Player**: solução mais simples para distinguir titulares de reservas — evita model extra

---

## Variáveis de Ambiente

```env
# Existentes
DATABASE_URL=postgresql://...
PORT=3000

# Novas
JWT_SECRET=<random-string-32-chars-min>
JWT_REFRESH_SECRET=<random-string-32-chars-min>
REDIS_URL=redis://localhost:6379
```

---

## Ordem de Implementação

1. `shared/prisma.ts` + `shared/redis.ts` + `shared/errors.ts` — fundação
2. `plugins/jwt.ts` + `shared/auth.middleware.ts` — autenticação
3. `modules/auth/` — register, login, refresh, logout
4. Migration Prisma (campo `isStarter`)
5. `modules/team/` — mine, style, lineup, public
6. `modules/player/` — list, detail
7. `modules/league/` — leagues, table, calendar, matches
8. `server.ts` refatorado — bootstrap com todos os módulos
9. Docker-compose atualizado (Redis)
10. Testes de integração
