# Fase 2 — Simulation Engine + Testes

**Status:** Concluída
**Objetivo:** Motor de simulação 100% funcional e testado de forma isolada.
**Critério de conclusão:** `npm test --workspace=packages/simulation-engine -- --coverage` acima de 90%.

---

## Estrutura de Arquivos

```
packages/simulation-engine/
├── src/
│   ├── index.ts              # Re-exporta tudo (API pública do package)
│   ├── types.ts              # Tipos centrais do motor (PlayerSnapshot, TeamSnapshot, etc.)
│   ├── match.ts              # Motor de partida (baseScore, effectiveScore, teamStrength, simulateMatch)
│   ├── highlights.ts         # Geração de destaques narrativos (3-5 por partida)
│   ├── player-state.ts       # Atualização pós-partida (form, morale, fatigue, xp)
│   └── tournament.ts         # Motor de torneio (grupos + eliminatórias)
├── __tests__/
│   ├── match.test.ts         # Testes do motor de partida
│   ├── highlights.test.ts    # Testes de destaques
│   ├── player-state.test.ts  # Testes de atualização de estado
│   └── tournament.test.ts    # Testes de torneio (bracket, grupos, eliminatórias)
├── vitest.config.ts
├── package.json
└── tsconfig.json
```

---

## Tarefa 1 — Tipos Centrais (`types.ts`)

Snapshots são versões "congeladas" dos dados do Prisma, sem dependência do banco. O motor trabalha apenas com esses tipos.

```ts
// Reutiliza tipos do shared-types
import type { Position, GameStyle, HighlightPhase } from '@oesm/shared-types';

interface PlayerSnapshot {
  id: string;
  nickname: string;
  position: Position;
  // Técnicos (1-100)
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
  // Mentais (1-100)
  mentality: number;
  leadership: number;
  coachability: number;
  lanExperience: number;
  // Estado flutuante
  form: number;       // 1-10
  morale: number;     // 1-10
  fatigue: number;    // 0-10
  xp: number;
}

interface TeamSnapshot {
  id: string;
  name: string;
  gameStyle: GameStyle;
  synergy: number;        // 0-15
  monthsTogether: number;
  players: PlayerSnapshot[];  // exatamente 5 (titulares)
}

interface Highlight {
  phase: HighlightPhase;
  text: string;
  mvpPlayerId?: string;
}

interface MatchResult {
  winnerId: string;
  loserId: string;
  scoreHome: number;   // 1 (vitória) ou 0
  scoreAway: number;   // 1 (vitória) ou 0
  homeWinProbability: number;
  highlights: Highlight[];
  playerPerformances: PlayerPerformance[];
}

interface PlayerPerformance {
  playerId: string;
  effectiveScore: number;
  phase: 'early' | 'mid' | 'late';  // fase onde mais se destacou
}

interface PlayerStateUpdate {
  playerId: string;
  formDelta: number;
  moraleDelta: number;
  fatigueDelta: number;
  xpGained: number;
}

// Torneio
interface TournamentInput {
  teams: TeamSnapshot[];
  format: 'groups_then_knockout' | 'single_elimination';
  groupCount?: number;        // quantos grupos (para fase de grupos)
  teamsPerGroup?: number;     // times por grupo
  advancePerGroup?: number;   // quantos avançam por grupo
}

interface TournamentMatchResult {
  teamAId: string;
  teamBId: string;
  stage: 'groups' | 'quarterfinals' | 'semifinals' | 'final';
  scoreA: number;
  scoreB: number;
  highlights: Highlight[];
}

interface TournamentResult {
  matches: TournamentMatchResult[];
  finalStandings: { teamId: string; position: number }[];
}
```

---

## Tarefa 2 — Motor de Partida (`match.ts`)

### 2.1 — POSITION_WEIGHTS

Pesos por posição refletem impacto no resultado da partida:

| Posição | Peso |
|---------|------|
| top     | 0.18 |
| jungle  | 0.22 |
| mid     | 0.22 |
| adc     | 0.23 |
| support | 0.15 |

### 2.2 — `baseScore(player): number`

Média ponderada dos atributos técnicos. O peso de cada atributo varia conforme a posição, mas uma fórmula geral inicial:

```
baseScore = (earlyGame * 0.25 + midGame * 0.30 + lateGame * 0.25 + consistency * 0.10 + adaptation * 0.10)
```

Retorna valor entre 0-100.

### 2.3 — `effectiveScore(player): number`

Aplica modificadores de estado flutuante sobre o baseScore:

```
formModifier    = (form - 5) * 0.03       // form 5 = neutro, 10 = +15%, 1 = -12%
moraleModifier  = (morale - 5) * 0.02     // morale 5 = neutro, 10 = +10%, 1 = -8%
fatigueModifier = fatigue * -0.015         // fatigue 0 = neutro, 10 = -15%

effectiveScore = baseScore * (1 + formModifier + moraleModifier + fatigueModifier)
```

Clamp entre 1 e 100.

### 2.4 — `teamStrength(team): number`

Nota composta do time:

```
// 1. Média ponderada dos jogadores por posição
avgPlayerScore = Σ (effectiveScore(player) * POSITION_WEIGHTS[player.position])

// 2. Bônus de sinergia (0-15 → 0% a +7.5% bonus)
synergyBonus = team.synergy * 0.005

// 3. Bônus de coesão mental (média de mentality + leadership do time)
mentalAvg = média(mentality + leadership) / 100
mentalBonus = mentalAvg * 0.05

// 4. Score final
teamStrength = avgPlayerScore * (1 + synergyBonus + mentalBonus)
```

### 2.5 — `simulateMatch(home, away): MatchResult`

```
sA = teamStrength(home)
sB = teamStrength(away)

// Fórmula de probabilidade (expoente 1.8 amplifica diferença de força)
P(home) = sA^1.8 / (sA^1.8 + sB^1.8)

// Sorteia vencedor com Math.random()
homeWins = Math.random() < P(home)
```

**Retorno:** MatchResult com scores (1-0 ou 0-1), probabilidade calculada, highlights e performances.

### 2.6 — Variância controlada

Adicionar pequena variância aleatória (±5%) ao teamStrength antes do cálculo de probabilidade para evitar determinismo excessivo:

```
variance = (Math.random() - 0.5) * 0.10  // ±5%
adjustedStrength = strength * (1 + variance)
```

### 2.7 — `simulateSeries(home, away, bestOf): SeriesResult`

Simula uma série MD3 ou MD5 chamando `simulateMatch` repetidamente até um time atingir o número de vitórias necessário.

**Formatos:**
| Contexto | Formato |
|----------|---------|
| Splits — fase regular | MD3 (bestOf: 3) |
| Splits — playoffs | MD5 (bestOf: 5) |
| Torneios — todos (grupos e eliminatórias) | MD5 (bestOf: 5) |

```
winsNeeded = ceil(bestOf / 2)  // 2 para MD3, 3 para MD5
while homeWins < winsNeeded AND awayWins < winsNeeded:
    game = simulateMatch(home, away)
    incrementar vencedor
```

**Retorno:** `SeriesResult` com winnerId, loserId, scoreHome/Away (vitórias na série), array de games individuais e highlights combinados.

---

## Tarefa 3 — Destaques Narrativos (`highlights.ts`)

### 3.1 — `generateHighlights(home, away, matchResult): Highlight[]`

Gera 3-5 eventos narrativos por partida.

### 3.2 — Fases e seleção de MVP

Para cada highlight:
1. Sorteia uma fase: `early`, `mid`, `late`
2. Seleciona MVP: jogador com maior `effectiveScore` ponderado pelo atributo da fase
   - `early` → peso em `earlyGame`
   - `mid` → peso em `midGame`
   - `late` → peso em `lateGame`
3. Gera 1 highlight `negative` se houve upset (time mais fraco venceu) ou desempenho ruim

### 3.3 — Templates de texto

Pool de templates por fase, com placeholder para nickname do MVP:

```
early: [
  "{player} dominou a lane phase com jogadas agressivas",
  "{player} conseguiu first blood e estabeleceu vantagem no early game",
  "A pressão de {player} no early garantiu controle de jungle"
]
mid: [
  "{player} liderou uma teamfight decisiva no mid game",
  "{player} fez um roaming perfeito que resultou em torre",
  "O controle de objetivo de {player} garantiu o Baron"
]
late: [
  "{player} brilhou no late game com posicionamento impecável",
  "{player} acertou uma engage decisiva que selou a partida",
  "A mecânica de {player} no teamfight final foi determinante"
]
negative: [
  "{player} teve dificuldades e não conseguiu impactar o jogo",
  "A falta de comunicação custou caro — {player} foi pego várias vezes",
  "Um erro de posicionamento de {player} resultou em baron para o oponente"
]
```

---

## Tarefa 4 — Atualização de Estado Pós-Partida (`player-state.ts`)

### 4.1 — `updatePlayerStates(players, won, streak): PlayerStateUpdate[]`

**Regras por resultado:**

| Condição | morale | fatigue | form | xp |
|----------|--------|---------|------|----|
| Vitória | +1 (cap 10) | +1 (cap 10) | sem mudança | +10-20 |
| Derrota | -1 (floor 1) | +1 (cap 10) | sem mudança | +5-10 |
| Streak 3+ vitórias | +2 adicional | — | sobe para 8-10 (random) | +10 bônus |
| Streak 3+ derrotas | -2 adicional | — | cai para 2-4 (random) | — |

### 4.2 — `resetFatigueBetweenRounds(players): PlayerStateUpdate[]`

Reduz fatigue parcialmente entre rodadas (ex: `-2`, floor 0).

### 4.3 — Clamp

Todos os valores respeitam limites:
- `form`: 1-10
- `morale`: 1-10
- `fatigue`: 0-10
- `xp`: 0+

---

## Tarefa 5 — Motor de Torneio (`tournament.ts`)

### 5.1 — Fase de Grupos (`runGroupStage`)

- Recebe N times divididos em grupos
- Round robin dentro de cada grupo (todos jogam contra todos)
- Classifica por: vitórias → saldo → confronto direto
- Retorna top N de cada grupo para a próxima fase

### 5.2 — Fase Eliminatória (`runKnockoutStage`)

- Bracket single elimination: quartas → semis → final
- Chaves cruzadas entre grupos (1º do grupo A vs 2º do grupo B, etc.)
- Cada partida usa `simulateMatch()`
- Retorna bracket completo com resultados

### 5.3 — `simulateTournament(input): TournamentResult`

Orquestra grupo + eliminatórias conforme o `format`:
- `groups_then_knockout`: fase de grupos → classificados → eliminatórias
- `single_elimination`: direto para bracket eliminatório

Retorna todas as partidas jogadas e standings finais.

---

## Tarefa 6 — Testes com Vitest

### Configuração

- `vitest.config.ts` no package com coverage provider `v8`
- Meta: cobertura > 90% em statements, branches, functions e lines

### Suíte de testes

**`match.test.ts`**
- `baseScore` retorna valor entre 0-100
- `baseScore` com atributos iguais retorna a média
- `effectiveScore` com form 5, morale 5, fatigue 0 ≈ baseScore
- `effectiveScore` com form 10 é maior que com form 1
- `effectiveScore` com fatigue 10 reduz score significativamente
- `effectiveScore` resultado sempre entre 1-100
- `teamStrength` com synergy alta retorna valor maior
- `simulateMatch` retorna MatchResult válido
- `simulateMatch` com times iguais → probabilidade ≈ 50%
- `simulateMatch` com time muito superior → probabilidade > 70%
- `simulateMatch` time mais fraco eventualmente vence (rodar N simulações)
- `simulateMatch` scores são sempre 1-0 ou 0-1

**`highlights.test.ts`**
- Gera entre 3-5 highlights por partida
- Cada highlight tem phase válida (early|mid|late|negative)
- mvpPlayerId é um ID válido de algum jogador da partida
- Texto do highlight contém nickname do MVP
- Pelo menos 1 highlight negative se houve upset

**`player-state.test.ts`**
- Vitória: morale sobe, fatigue sobe, xp sobe
- Derrota: morale desce, fatigue sobe, xp sobe (menor)
- Streak 3 vitórias: form sobe para 8-10
- Streak 3 derrotas: form cai para 2-4
- Clamp: morale nunca > 10 nem < 1
- Clamp: fatigue nunca > 10 nem < 0
- Clamp: form nunca > 10 nem < 1
- Reset fatigue entre rodadas reduz corretamente

**`tournament.test.ts`**
- Fase de grupos com 8 times em 2 grupos → round robin correto
- Classificação correta por vitórias
- Fase eliminatória com 4 times gera bracket correto (semis + final)
- Torneio completo com 8 times gera resultado final com positions 1-8
- Torneio single_elimination com 4 times gera 3 partidas
- Todos os times recebem `finalPosition`

---

## Decisões Técnicas

- **Sem dependência de Prisma/banco:** O motor recebe snapshots puros e retorna resultados. A camada de persistência fica na API (Fase 4).
- **Determinismo em testes:** Funções que usam `Math.random()` aceitarão seed opcional ou mock do random nos testes para resultados reproduzíveis.
- **Imports:** O package importa tipos de `@oesm/shared-types` (Position, GameStyle, HighlightPhase).
- **Sem side effects:** Todas as funções são puras — recebem dados, retornam dados.

---

## Ordem de Implementação

1. `types.ts` — tipos sem dependência
2. `match.ts` + `match.test.ts` — core do motor
3. `highlights.ts` + `highlights.test.ts` — narrativa
4. `player-state.ts` + `player-state.test.ts` — atualização de estado
5. `tournament.ts` + `tournament.test.ts` — torneios
6. `index.ts` — re-exporta API pública
7. Cobertura final > 90%
