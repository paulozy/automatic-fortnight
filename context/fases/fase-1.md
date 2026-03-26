# Fase 1 — Setup do Monorepo + Prisma + Seed CBLOL

**Status:** Concluída
**Objetivo:** Infraestrutura base do projeto funcionando com dados reais no banco.
**Critério de conclusão:** `npm run db:seed` popula a liga CBLOL com times e jogadores reais.

---

## Plano de Execução

### 1. Monorepo pnpm workspaces

- `pnpm-workspace.yaml` com 4 packages
- `apps/api` — Fastify + TypeScript + Prisma
- `apps/web` — React + Vite + Tailwind (scaffold mínimo)
- `packages/simulation-engine` — TS puro
- `packages/shared-types` — tipos compartilhados
- `package.json` raiz com scripts globais

### 2. TypeScript

- `tsconfig.json` base na raiz (target ES2022, module NodeNext)
- `tsconfig.json` em cada package herdando da base com project references
- Paths configurados para resolução entre packages

### 3. Prisma + PostgreSQL

**16 Models conforme ARCH seção 3.1:**

1. **User** — id, email, passwordHash, username, prestigeLevel, prestigeXp, createdAt
2. **Season** — id, year, status (active|finished), currentDay, startedAt
3. **Region** — id, name, slug, tier (major|minor)
4. **League** — id, seasonId, regionId, status
5. **Split** — id, leagueId, number (1|2|3), status (scheduled|regular|playoffs|finished), startDay, endDay
6. **Match** — id, splitId, teamHomeId, teamAwayId, scoreHome?, scoreAway?, scheduledDay, status
7. **MatchHighlight** — id, matchId, phase, text, mvpPlayerId?
8. **Team** — id, leagueId, userId?, name, isAi, budget, coins, fanBase, gameStyle, synergy, monthsTogether
9. **Player** — id, teamId?, nickname, realName?, nationality, position, secondaryPosition?, age, potential, earlyGame, midGame, lateGame, consistency, adaptation, mentality, leadership, coachability, lanExperience, form, morale, fatigue, xp, marketValue, contractEndsSplit?, isFreeAgent
10. **Transfer** — id, playerId, fromTeamId?, toTeamId, fee, type, completedAt
11. **Tournament** — id, seasonId, name, type, status, splitNumber, startDay, endDay
12. **TournamentParticipant** — id, tournamentId, teamId, regionSlug, seed, finalPosition?
13. **TournamentMatch** — id, tournamentId, teamAId, teamBId, stage, scoreA?, scoreB?, scheduledDay, status
14. **TournamentMatchHighlight** — id, matchId, phase, text
15. **DailyLogin** — id, userId, streak, lastLogin
16. **Mission** — id, key, difficulty, coinsReward
17. **UserMission** — id, userId, missionId, status, assignedAt

### 4. Seed CBLOL

**Season:** year 1, status "active", currentDay 1

**Region:** CBLOL (slug: "cblol", tier: "minor")

**League:** vinculada à Season + Region, status "active"

**3 Splits:**
- Split 1: startDay 6, endDay 55
- Split 2: startDay 71, endDay 120
- Split 3: startDay 141, endDay 215

**10 Times reais do CBLOL 2024/2025:**
1. paiN Gaming
2. LOUD
3. FURIA
4. RED Canids
5. INTZ
6. Fluxo
7. Liberty
8. KaBuM! eSports
9. MIBR
10. Los Grandes

**5 Jogadores por time** com atributos estimados baseados em performance real.
- Posições: top, jungle, mid, adc, support
- Atributos técnicos: 40-85 (variando por skill do jogador)
- Atributos mentais: 30-80
- Estado inicial: form 5, morale 7, fatigue 0

### 5. Scripts

```json
{
  "db:migrate": "pnpm --filter api exec prisma migrate dev",
  "db:seed": "pnpm --filter api exec prisma db seed",
  "dev": "pnpm --filter api dev"
}
```

---

## Decisões Técnicas

- **Node >= 18** como requisito mínimo
- **Fastify** (não Express/NestJS) conforme ARCH
- **UUID** como PK em todas as tabelas
- **Prisma** com preview features habilitadas conforme necessidade
- **pnpm** como package manager exclusivo
- Seed usa dados reais de jogadores CBLOL 2024/2025
