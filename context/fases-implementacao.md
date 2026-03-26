# Esports Manager — Fases de Implementação (Backend)

Referência: ARCH seção 10.4 + GDD seção 10

---

## Fase 1 — Setup do Monorepo + Prisma + Seed CBLOL

**Objetivo:** Infraestrutura base do projeto funcionando com dados reais no banco.

**Critério de conclusão:** `pnpm db:seed` popula a liga CBLOL com times e jogadores reais.

### Tarefas

1. **Inicializar monorepo pnpm workspaces**
   - `pnpm-workspace.yaml` com 4 packages
   - `apps/api` — Fastify + TypeScript + Prisma
   - `apps/web` — React + Vite + Tailwind (apenas scaffold, sem implementação)
   - `packages/simulation-engine` — TS puro
   - `packages/shared-types` — tipos compartilhados

2. **Configurar TypeScript**
   - `tsconfig.json` base na raiz com project references
   - `tsconfig.json` em cada package herdando da base

3. **Configurar Prisma + PostgreSQL**
   - Schema completo conforme ARCH seção 3.1 (16 models)
   - Models: User, Season, Region, League, Split, Match, MatchHighlight, Team, Player, Transfer, Tournament, TournamentParticipant, TournamentMatch, TournamentMatchHighlight, DailyLogin, Mission, UserMission
   - Migration inicial

4. **Seed de dados do CBLOL**
   - Season year 1, status "active", currentDay 1
   - Region: CBLOL (tier minor)
   - League vinculada à Season + Region
   - 3 Splits com dias conforme calendário da ARCH seção 5.3
   - 8-10 times reais do CBLOL (paiN, LOUD, FURIA, RED, INTZ, Fluxo, Liberty, KaBuM, etc.)
   - 5 jogadores por time com atributos técnicos, mentais e estado inicial
   - Jogadores reais do CBLOL 2024/2025 com atributos estimados

5. **Scripts do monorepo**
   - `pnpm db:migrate` — roda prisma migrate dev
   - `pnpm db:seed` — popula o banco
   - `pnpm dev` — inicia API em modo dev

---

## Fase 2 — Simulation Engine + Testes

**Objetivo:** Motor de simulação 100% funcional e testado de forma isolada.

**Critério de conclusão:** `vitest --coverage` acima de 90% no package simulation-engine.

### Tarefas

1. **Tipos centrais** (`packages/simulation-engine/src/types.ts`)
   - PlayerSnapshot, TeamSnapshot, MatchResult, Highlight
   - MatchInput, TournamentInput, TournamentResult

2. **Motor de partida** (`match.ts`)
   - POSITION_WEIGHTS por posição (top, jungle, mid, adc, support)
   - `baseScore(player)` — média ponderada dos atributos técnicos
   - `effectiveScore(player)` — aplica modificadores de form/morale/fatigue
   - `teamStrength(team)` — nota média + multiplicadores mentais + sinergia + estilo
   - `simulateMatch(home, away)` — calcula probabilidade e sorteia vencedor
   - Fórmula: `P(A) = sA^1.8 / (sA^1.8 + sB^1.8)`

3. **Destaques narrativos** (`highlights.ts`)
   - Gera 3-5 eventos narrativos por partida
   - Fases: early, mid, late, negative
   - MVP do destaque = jogador com maior (ou menor) nota efetiva na fase
   - Templates de texto por fase/atributo conforme GDD seção 7.4

4. **Atualização de estado pós-partida** (`player-state.ts`)
   - Vitória: morale +1 (cap 10), fatigue +1, XP pequeno
   - Derrota: morale -1 (floor 1), fatigue +1, XP pequeno
   - Sequência 3 vitórias: form sobe para 8-10, boost moral
   - Sequência 3 derrotas: form cai para 2-4
   - Fadiga reseta parcialmente entre rodadas

5. **Motor de torneio** (`tournament.ts`)
   - Fase de grupos (round robin dentro dos grupos)
   - Fase eliminatória (quartas, semis, final)
   - Gera bracket e processa rodada por rodada

6. **Testes com Vitest** (`__tests__/`)
   - `match.test.ts` — baseScore, effectiveScore, teamStrength, simulateMatch
   - `highlights.test.ts` — geração de destaques
   - `player-state.test.ts` — atualização de form/morale/fatigue/xp
   - `tournament.test.ts` — bracket, grupos, eliminatórias
   - Testes de edge case: empates de força, valores extremos (form 1, fatigue 10)
   - Meta: cobertura > 90%

---

## Fase 3 — API: auth, team, player, league

**Objetivo:** Usuário consegue criar conta, ver elenco e tabela de classificação.

**Critério de conclusão:** Rotas funcionais testadas com Supertest.

### Tarefas

1. **Shared** (`apps/api/src/shared/`)
   - `prisma.ts` — singleton do PrismaClient
   - `errors.ts` — classes de erro HTTP padronizadas
   - `auth.middleware.ts` — middleware JWT que valida access token

2. **Módulo Auth** (`apps/api/src/modules/auth/`)
   - `POST /auth/register` — cria usuário (email, username, password → bcrypt hash)
   - `POST /auth/login` — retorna { accessToken, refreshToken }
   - `POST /auth/refresh` — renova access token via refresh token (Redis)
   - `POST /auth/logout` — invalida refresh token no Redis
   - JWT duplo: access (15min) + refresh (30d, httpOnly cookie + Redis)
   - Chave Redis: `refresh:<userId>:<tokenId>` com TTL 30d

3. **Módulo Team** (`apps/api/src/modules/team/`)
   - `GET /teams/mine` — time do usuário autenticado (elenco, budget, estilo)
   - `PATCH /teams/mine/style` — atualiza gameStyle (aggressive/balanced/teamfight/splitpush)
   - `GET /teams/:id` — dados públicos de qualquer time
   - `GET /teams/:id/players` — elenco completo com atributos
   - `PATCH /teams/mine/lineup` — define escalação titular e substitutos

4. **Módulo Player** (`apps/api/src/modules/player/`)
   - Consulta de jogadores por time ou posição
   - Exibição de atributos técnicos, mentais e estado flutuante

5. **Módulo League** (`apps/api/src/modules/league/`)
   - `GET /leagues` — lista ligas disponíveis
   - `GET /leagues/:id` — detalhes (times, splits, status)
   - `GET /leagues/:id/table` — tabela de classificação do split atual
   - `GET /leagues/:id/calendar` — calendário de rodadas com status
   - `GET /splits/:id/matches` — partidas de um split com resultados e highlights

6. **Server bootstrap** (`apps/api/src/server.ts`)
   - Fastify com registro de plugins por módulo
   - CORS configurado
   - Redis connection
   - BullMQ queues setup (preparação para Fase 4)

---

## Fase 4 — Jobs: advance-day + simulate-round

**Objetivo:** Rodadas simulam automaticamente dia a dia.

**Critério de conclusão:** Job advance-day incrementa dia, detecta partidas e dispara simulate-round que persiste resultados.

### Tarefas

1. **Filas BullMQ** (`apps/api/src/jobs/`)
   - Setup das filas: advance-day, simulate-round, update-player-states
   - Workers in-process (mesmo processo da API)

2. **advance-day.job.ts**
   - Incrementa `Season.currentDay`
   - Verifica partidas agendadas para o dia → enfileira simulate-round
   - Verifica torneios ativos para o dia → enfileira simulate-tournament
   - Verifica último dia da temporada (dia 241) → enfileira end-season
   - Cron diário 00:00 UTC

3. **simulate-round.job.ts**
   - Busca partidas do dia no Postgres (status: scheduled)
   - Para cada partida: monta TeamSnapshot dos dois times
   - Chama `simulateMatch()` do simulation-engine
   - Persiste scoreHome, scoreAway, status = finished
   - Persiste highlights (MatchHighlight)
   - Enfileira update-player-states

4. **update-player-states** (sub-job)
   - Atualiza form, morale, fatigue e XP de cada jogador das partidas do dia
   - Aplica regras de sequência (3 vitórias/derrotas consecutivas)

5. **Geração de calendário de partidas**
   - Round robin: todos contra todos dentro de cada split
   - Distribui partidas nos dias do calendário (ARCH seção 5.3)
   - Split 1: dias 6-45 (regular), 46-55 (playoffs)
   - Split 2: dias 71-110 (regular), 111-120 (playoffs)
   - Split 3: dias 141-200 (regular), 201-215 (playoffs)

---

## Fase 5 — API + Jobs: Torneios (First Stand, MSI, Worlds)

**Objetivo:** Torneio gera bracket, simula fases e encerra corretamente.

**Critério de conclusão:** Torneio completo simulável do início ao fim com bracket persistido.

### Tarefas

1. **simulate-tournament.job.ts**
   - Processa fase atual do torneio (grupos ou eliminatórias)
   - Fase de grupos: round robin, classifica top N
   - Fase eliminatória: quartas → semis → final
   - Persiste TournamentMatch com scores e highlights
   - Atualiza status do torneio (groups → playoffs → finished)
   - Atualiza finalPosition dos TournamentParticipant

2. **Criação automática de torneios**
   - First Stand (dias 56-65): top do split 1 por região
   - MSI (dias 121-135): top do split 2 por região
   - Worlds (dias 216-240): top do split 3 por região
   - Regional Cup: em paralelo com internacionais, para não classificados
   - Vagas por região conforme GDD seção 2.3:
     - LCK/LPL: 2 vagas (First Stand, MSI), 2-3 vagas (Worlds)
     - LEC/LCS: 1 vaga (First Stand, MSI), 2 vagas (Worlds)
     - CBLOL: 1 vaga (First Stand, MSI), 2 vagas (Worlds)

3. **Times IA internacionais**
   - Gerar times representantes de LCK, LPL, LEC, LCS para os torneios
   - Atributos proporcionais ao tier da região (majors mais fortes)

4. **Módulo Tournament API**
   - `GET /tournaments` — lista torneios da temporada com status
   - `GET /tournaments/:id` — detalhes (participantes, bracket, fase)
   - `GET /tournaments/:id/bracket` — bracket completo
   - `GET /tournaments/:id/matches` — partidas com highlights

---

## Fase 6 — Job: end-season + API: choose-league

**Objetivo:** Temporada encerra e jogador escolhe nova liga.

**Critério de conclusão:** Fluxo completo de encerramento + reinício de temporada.

### Tarefas

1. **end-season.job.ts**
   - Fecha Season (status = finished)
   - Gera ranking final de todas as ligas
   - Registra conquistas/títulos no perfil do usuário (prestige XP)
   - Limpa estado transitório
   - Aguarda input do usuário para nova liga

2. **API Season**
   - `GET /season/current` — dados da temporada ativa (dia, fase, próximos eventos)
   - `POST /season/choose-league` — jogador escolhe liga para próxima temporada
     - Pode repetir mesma liga ou trocar de região
     - Cria nova Season, nova League, novo Team com budget padrão
     - Gera novos times IA com jogadores frescos

3. **Fluxo de reinício** (conforme GDD seção 2.5)
   - Elenco, mercado e finanças reiniciados
   - Jogador mantém apenas prestígio acumulado (prestigeLevel, prestigeXp)

---

## Fase 7 — API: Market

**Objetivo:** Compra e venda de jogadores funcionando.

**Critério de conclusão:** Jogador pode comprar, vender e dispensar jogadores via API.

### Tarefas

1. **Módulo Market** (`apps/api/src/modules/market/`)
   - `GET /market/players` — lista jogadores disponíveis
     - Free agents (isFreeAgent = true)
     - Jogadores à venda por times IA
     - Filtros: position, minRating, maxPrice
   - `POST /market/buy` — compra jogador
     - Body: { playerId, fromTeamId? }
     - Valida budget do time comprador
     - Se fromTeam: valida valor >= marketValue, deduz do budget, credita ao vendedor
     - Se free agent: sem taxa de transferência
     - Cria registro Transfer
     - Atualiza Player (teamId, isFreeAgent)
   - `POST /market/sell` — coloca jogador à venda
     - Body: { playerId, askingPrice }
     - Valida que jogador pertence ao time do usuário
   - `POST /market/release` — dispensa jogador
     - Jogador vira free agent sem taxa

2. **Regras de mercado** (conforme GDD seção 5)
   - Sem restrições regionais ou salary cap
   - Mercado sempre aberto (janelas entre splits dão bônus, não bloqueiam)
   - Times IA aceitam oferta >= marketValue, contraproposta se abaixo
   - Pool de free agents sempre populado pelo sistema

3. **Atualização de sinergia**
   - Reset parcial de synergy do time ao contratar/dispensar jogador
   - Resetar monthsTogether para o novo jogador

---

## Fase 8 — Frontend: Todas as Telas
 
**Objetivo:** Fluxo completo jogável no browser com identidade visual de jogo, não de dashboard corporativo.
 
**Critério de conclusão:** Todas as telas funcionais consumindo a API, com a linguagem visual definida abaixo aplicada de forma consistente.
 
---
 
### 8.0 — Setup técnico
 
- React 18 + Vite + TailwindCSS + Zustand + React Query + React Router
- Fontes: `Exo 2` (display, peso 700–900) + `Rajdhani` (corpo, peso 500–700) + `JetBrains Mono` (números/mono) — via Google Fonts
- Instalar dependências de UI: `clsx`, `tailwind-merge` para composição de classes
 
---
 
### 8.1 — Design system (aplicar em TODAS as telas)
 
#### Paleta de cores (CSS variables globais)
 
```css
--bg:     #0A0C18   /* fundo raiz */
--bg1:    #0F1120   /* cards e painéis */
--bg2:    #141728   /* superfícies secundárias */
--bg3:    #1A1F36   /* inputs, hover states */
--bg4:    #212745   /* bordas ativas, selecionados */
--line:   rgba(255,255,255,0.07)
--line2:  rgba(255,255,255,0.13)
 
--blue:   #4F8EFF   /* ação principal, seu time */
--teal:   #00DDB4   /* sucesso, vitória, forma alta */
--gold:   #FFD166   /* coins, posição, ranking */
--gold2:  #B8860B   /* texto sobre fundo gold */
--red:    #FF4D6D   /* derrota, adversário, perigo */
--purple: #A78BFA   /* estilo de jogo, neutro especial */
--orange: #FF9052   /* Worlds, conquistas, streak */
--green:  #3DDC84   /* missões concluídas */
```
 
#### Tipografia
 
- Títulos de tela e nomes de time: `Exo 2`, peso 900, letter-spacing positivo
- Números grandes (OVR, placar, dias, coins): `Exo 2`, peso 900
- Texto de UI, labels, botões: `Rajdhani`, peso 600–700
- Valores técnicos, timestamps, contadores: `JetBrains Mono`, peso 500
 
#### Border radius
 
- Cards grandes (club card, match hero): `18px`
- Cards médios (player chip, painel): `14px`
- Elementos pequenos (badges, pills, botões): `8px`
- Pills/tags arredondados: `20px`
 
#### Sombras e brilho
 
- Botão de ação principal: `box-shadow: 0 4px 18px rgba(79,142,255,.35), inset 0 1px 0 rgba(255,255,255,.15)`
- Hover em botão principal: `0 8px 28px rgba(79,142,255,.5)`
- Botão gold (coletar, resgatar): `0 4px 14px rgba(255,209,102,.25)`
- Cards de jogador em hover: `0 12px 32px rgba(0,0,0,.5)`
- Nunca usar `drop-shadow` nos cards — usar `box-shadow` para manter performance
 
#### Grain overlay
 
Aplicar em `body::after` com `position: fixed`, `pointer-events: none`, `z-index: 999`, `opacity: 0.025` — adiciona textura sutil que diferencia do visual "liso de SaaS".
 
#### Animações
 
- `blink`: ponto ao vivo em partidas e eventos ativos — `opacity` entre 1 e 0.4, `2s ease-in-out infinite`
- `hover em player card`: `transform: translateY(-5px) scale(1.02)`, `transition: 0.2s`
- `hover em botão primário`: `translateY(-2px)`, `transition: 0.15s`
- Evitar animações complexas — impacto visual deve vir de cores e tipografia, não de movimento excessivo
 
---
 
### 8.2 — Componentes base (criar antes das telas)
 
#### `<PlayerCard position ovr name form morale fatigue />`
 
Card estilo colecionável, modelo dos player cards do OSM/FUT:
 
- Fundo com gradiente saturado por posição:
  - TOP: `linear-gradient(160deg, #1237A8, #2F68FF, #4F3CC4)`
  - JG: `linear-gradient(160deg, #0A5E4A, #0FA88A, #0DD9AA)`
  - MID: `linear-gradient(160deg, #0D2F7A, #1A56DB, #4F8EFF)`
  - ADC: `linear-gradient(160deg, #7A0D22, #CC2244, #FF4D6D)`
  - SUP: `linear-gradient(160deg, #6A4500, #B8860B, #FFD166)`
- Overlay de brilho: `linear-gradient(135deg, rgba(255,255,255,.12) 0%, transparent 50%, rgba(0,0,0,.2) 100%)`
- Topo: badge de posição (esquerda) + nota OVR (direita, `Exo 2` 900)
- Centro: área de avatar do jogador (silhueta ou foto futura)
- Rodapé com `backdrop-filter: blur(4px)` e `background: rgba(0,0,0,.45)`: nome em `Exo 2` 900 + pills de estado (F/M/D)
- Pills de estado: `st-hi` (teal), `st-md` (gold), `st-lo` (red) conforme valor
  - Forma alta (≥7): teal — Moral alta (≥7): teal — Fadiga alta (≥7): red
 
#### `<TeamShield letter gradient />`
 
Escudo em `clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)` com gradiente por time. Usar no confronto de partidas.
 
#### `<CoinsDisplay amount />`
 
Pill com `background: rgba(255,209,102,.1)`, borda gold, coin-ball como `radial-gradient(circle at 35% 35%, #ffe08a, #c9920a)` e valor em `Exo 2` 700.
 
#### `<SplitProgress splits />`
 
Três botões encostados (border-radius só nas extremidades) mostrando S1/S2/S3 com estados: `done` (teal), `now` (blue pulsando), inativo (cinza).
 
#### `<EventList events />`
 
Lista de eventos da temporada com dot colorido, nome, dias e pill de status. Evento ativo tem borda gold e fundo `rgba(255,209,102,.05)`.
 
#### `<WinProbBar you opp />`
 
Barra dividida: lado esquerdo `linear-gradient(90deg, #1A56DB, #00DDB4)`, lado direito `rgba(255,77,109,.35)`. Números em `Exo 2` — você em teal, adversário em red apagado.
 
#### `<MissionRow type title progress reward onClaim />`
 
Fundo `bg1`, borda `line`, ícone colorido por tipo (easy/med/hard), barra de progresso fina, valor em gold. Botão "RESGATAR" só aparece quando `progress === 100`.
 
#### `<StreakDay day reward done today />`
 
Célula de dia de streak com estados: `done` (fundo teal translúcido), `today` (fundo gold com glow), inativo (cinza). Grid de 7 colunas.
 
#### `<PrimaryButton />`
 
`Exo 2` 900, `letter-spacing: 1px`, gradiente azul, `border-radius: 12px`, sombra de glow. Sempre com `transition` de transform e box-shadow no hover.
 
#### `<GoldButton />`
 
Mesmo padrão mas `linear-gradient(135deg, #B8860B, #FFD166)`, cor do texto `#1A1000` (escuro sobre gold).
 
#### `<Panel title action />`
 
Container padrão: `background: bg1`, `border: 1px solid line2`, `border-radius: 18px`, `padding: 16px 18px`. Título em `Exo 2` 900.
 
---
 
### 8.3 — Telas
 
#### Topbar (componente global)
 
- `position: sticky; top: 0; z-index: 100`
- `background: rgba(10,12,24,0.92); backdrop-filter: blur(12px)`
- Logo `ESPORTSMGR` com "MGR" em azul
- `<SplitProgress />` centralizado
- `<CoinsDisplay />` + avatar do usuário à direita
 
#### `/login` e `/register`
 
- Fundo `bg` com radial gradient central sutil em azul
- Formulário centralizado em card `bg1`, `border-radius: 18px`
- Logo grande no topo do card
- Inputs com fundo `bg2`, borda `line2`, foco em `--blue`
- Botão submit: `<PrimaryButton />`
- Link de troca entre login/registro abaixo do botão
 
#### `/onboarding` — Escolha de liga
 
- Título grande em `Exo 2` 900: "ESCOLHA SUA LIGA"
- Grid de cards de liga, cada um com:
  - Banner com gradiente de cor da região
  - Nome da liga em destaque (`Exo 2` 900)
  - País/região abaixo em `Rajdhani` 600
  - Tier badge: MAJOR (gold) ou MINOR (blue)
  - Orçamento inicial
  - Hover: `border-color: --blue`, leve `translateY(-3px)`
  - Selecionado: borda azul espessa + glow
 
#### `/` — Dashboard
 
Layout em grid 3 colunas:
 
- **Coluna 1:** Club Card (banner com gradiente do time, emblem circular, nome, stats de V/D/posição, barra de sinergia)
- **Coluna 2:** Match Hero (confronto com `<TeamShield>` dos dois times, `<WinProbBar>`, estilo de jogo, `<PrimaryButton>` "VER PARTIDA")
- **Coluna 3 (rows 1-2):** Season Tracker (dia atual com barra de progresso + `<EventList>`)
- **Coluna 1-2 (row 2):** Roster Strip (`<PlayerCard>` dos 5 titulares em linha)
- **Row 3:** Missões (col 1) + Streak (col 2) + Caminho ao Worlds (col 3)
 
#### `/team` — Elenco
 
- Header: nome do time, nota média, estilo de jogo (dropdown editável), sinergia
- Grid 3 colunas de `<PlayerCard>` para titulares
- Seção separada para substitutos (cards com opacidade reduzida e borda tracejada)
- Clique no card abre drawer lateral com atributos detalhados (todas as 9 notas em barras)
- Botão "Ir ao mercado" em card vazio (slot sem jogador)
 
#### `/league` — Liga
 
- Header: nome da liga, split atual, fase (regular/playoffs), rodadas restantes
- Badges de classificação visíveis: `WORLDS` (gold), `PLAYOFFS` (blue)
- Tabela com: pos (colorida: gold 1°, prata 2°, bronze 3°), time, V, D, Pts, forma dos últimos 5 (pills W/L), badge de classificação
- Linha do time do usuário: `background: rgba(79,142,255,.08)`, borda esquerda azul
- Seção de calendário abaixo: rodadas com status (jogado/agendado/hoje)
 
#### `/match/:id` — Partida
 
- Header: placar grande centralizado em `Exo 2` 900 (ex: `1 : 0`)
  - Time vencedor em `--t0`, perdedor com `opacity: .4`
  - Badge "VITÓRIA" em teal ou "DERROTA" em red
- `<TeamShield>` de cada lado flanqueando o placar
- Abaixo: grid 2 colunas
  - Esquerda: 3–5 `<HighlightCard>` com fase (early/mid/late/negative) e texto narrativo
  - Direita: painel com barra de força comparada, probabilidade pré-jogo, sinergia, XP ganho
 
#### `/market` — Mercado
 
- Filtros de posição em pills horizontais (Todos / TOP / JG / MID / ADC / SUP / Free Agents)
- Lista de jogadores: cada item tem OVR colorido (gold se ≥85, blue se ≥75, cinza abaixo), nome, meta, atributos EG/MG/LG resumidos, preço em gold e botão de ação
- Botão "CONTRATAR" (free agent) ou "OFERECER" (time IA): `<PrimaryButton>` menor
- "Sem saldo" desabilita o botão com `cursor: not-allowed` e cor cinza
- Barra lateral de filtros: range de OVR, potencial mínimo, posição, preço máximo
 
#### `/tournament/:id` — Torneio
 
- Header: nome do torneio (First Stand / MSI / Worlds), fase atual, badge AO VIVO se em andamento
- Stats do time do usuário: status (classificado/eliminado), próxima partida ou resultado final
- Bracket visual horizontal: Quartas → Semis → Final
  - Cada confronto: card com dois times, scores se finalizado, borda azul se em andamento
  - Time do usuário: nome em azul com tag "[CBLOL]"
  - Conectores entre fases: linha horizontal fina
 
#### `/season-end` — Fim de temporada
 
- Fundo com partículas/glow central em orange (efeito de celebração ou encerramento)
- Troféu grande centralizado
- Ranking final da liga em tabela
- Seção "Conquistas desta temporada": grid de badges desbloqueados
- Card de destaque: "Você classificou para o Worlds!" (se aplicável) ou resultado final
- `<GoldButton>` grande: "ESCOLHER NOVA LIGA" → redireciona para `/onboarding`
 
---
 
### 8.4 — State management
 
- **Zustand:** auth (accessToken, user, isAuthenticated), ui (sidebarOpen, activeModal)
- **React Query:** todo dado do servidor
  - `useMyTeam()` → `GET /teams/mine` — cache 30s, refetch on focus
  - `useLeagueTable()` → `GET /leagues/:id/table` — cache 60s
  - `useMatchResult()` → `GET /match/:id` — cache infinito (imutável)
  - `useTournament()` → `GET /tournaments/:id` — cache 30s
  - `useDailyMissions()` → `GET /daily/missions` — cache 5min
  - `useSeasonProgress()` → `GET /season/current` — cache 60s
- Invalidação explícita após mutações (compra, venda, claim de missão)
 
---
 
## Fase 9 — Daily Login + Missions
 
**Objetivo:** Loops de retenção ativos.
 
**Critério de conclusão:** Login diário com streak de 7 dias e 3 missões diárias funcionando.
 
### Tarefas
 
1. **Daily Login API**
   - `GET /daily/login` — retorna streak atual e recompensa do dia
   - `POST /daily/login/claim` — reivindica recompensa
   - Streak de 7 dias com rewards conforme GDD seção 8.3:
     - Dia 1: 100 coins → Dia 7: 1000 coins + 50 RP
   - Reset se perder um dia
 
2. **Daily Missions API**
   - `GET /daily/missions` — lista 3 missões do dia com status
   - `POST /daily/missions/:id/claim` — reivindica recompensa de missão concluída
   - 3 missões sorteadas por dia (fácil, média, difícil)
   - Renovam à meia-noite
   - Contextuais conforme fase da temporada
 
3. **Verificação automática de missões**
   - Checar progresso após cada simulação/ação relevante
   - Atualizar status: active → completed → claimed
 
---
 
## Fase 10 — QA End-to-End
 
**Objetivo:** Temporada completa jogável do dia 1 ao dia 241.
 
**Critério de conclusão:** Uma temporada inteira simulada sem erros, do setup até o fim.
 
### Tarefas
 
1. **Teste de temporada completa**
   - Simular 241 dias consecutivos via advance-day
   - Verificar que todos os splits rodam (regular + playoffs)
   - Verificar que os 3 torneios internacionais completam
   - Verificar que Regional Cup funciona em paralelo
   - Verificar end-season e reinício de temporada
 
2. **Ajustes de balanceamento**
   - Validar que times mais fortes vencem mais (sem ser determinístico)
   - Validar que upsets acontecem (~15-25% das vezes entre times desiguais)
   - Ajustar atributos dos jogadores do seed se necessário
   - Validar economia: budget não vai negativo, premiações fazem sentido
 
3. **Testes de integração**
   - API routes com Supertest
   - Fluxos completos: register → choose team → simulate season → end
   - Edge cases: time sem 5 jogadores, budget insuficiente, etc.
 
4. **Performance**
   - Simulação de 241 dias deve completar em tempo razoável
   - Queries não devem ter N+1
 
---
 
## Referência: Calendário da Temporada (ARCH seção 5.3)
 
| Dias | Evento |
|------|--------|
| 1-5 | Setup inicial — jogador configura time e elenco |
| 6-45 | Split 1 — fase regular (round robin) |
| 46-55 | Split 1 — playoffs |
| 56-65 | First Stand — torneio internacional |
| 66-70 | Intervalo — janela de transferências bônus |
| 71-110 | Split 2 — fase regular |
| 111-120 | Split 2 — playoffs |
| 121-135 | MSI — torneio internacional |
| 136-140 | Intervalo |
| 141-200 | Split 3 — fase regular |
| 201-215 | Split 3 — playoffs |
| 216-240 | Worlds — torneio internacional |
| 241 | Fim de temporada — end-season job |
