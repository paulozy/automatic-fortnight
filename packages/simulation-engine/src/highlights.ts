import type { HighlightPhase } from '@oesm/shared-types';
import type { TeamSnapshot, PlayerSnapshot, Highlight, MatchResult, RandomFn } from './types.js';

const TEMPLATES: Record<HighlightPhase, string[]> = {
  early: [
    '{player} dominou a lane phase com jogadas agressivas',
    '{player} conseguiu first blood e estabeleceu vantagem no early game',
    'A pressão de {player} no early garantiu controle de jungle',
    '{player} aplicou pressão constante na lane, forçando o oponente a recuar',
    'O early game agressivo de {player} definiu o ritmo da partida',
  ],
  mid: [
    '{player} liderou uma teamfight decisiva no mid game',
    '{player} fez um roaming perfeito que resultou em torre',
    'O controle de objetivo de {player} garantiu o Baron',
    '{player} encontrou uma pick crucial que abriu o mapa',
    'A visão de jogo de {player} no mid game criou vantagem numérica',
  ],
  late: [
    '{player} brilhou no late game com posicionamento impecável',
    '{player} acertou uma engage decisiva que selou a partida',
    'A mecânica de {player} no teamfight final foi determinante',
    '{player} carregou o time nas teamfights do late game',
    'O split push de {player} no late game forçou o oponente a dividir recursos',
  ],
  negative: [
    '{player} teve dificuldades e não conseguiu impactar o jogo',
    'A falta de comunicação custou caro — {player} foi pego várias vezes',
    'Um erro de posicionamento de {player} resultou em baron para o oponente',
    '{player} não conseguiu acompanhar o ritmo do adversário',
    'Uma decisão questionável de {player} custou uma teamfight importante',
  ],
};

function pickMvpForPhase(
  players: PlayerSnapshot[],
  phase: 'early' | 'mid' | 'late',
  rand: RandomFn,
): PlayerSnapshot {
  const sorted = [...players].sort((a, b) => {
    const attrA = phase === 'early' ? a.earlyGame : phase === 'mid' ? a.midGame : a.lateGame;
    const attrB = phase === 'early' ? b.earlyGame : phase === 'mid' ? b.midGame : b.lateGame;
    return attrB - attrA;
  });
  const topN = sorted.slice(0, Math.min(3, sorted.length));
  return topN[Math.floor(rand() * topN.length)];
}

function pickNegativeMvp(players: PlayerSnapshot[], rand: RandomFn): PlayerSnapshot {
  const sorted = [...players].sort((a, b) => {
    const avgA = (a.earlyGame + a.midGame + a.lateGame) / 3;
    const avgB = (b.earlyGame + b.midGame + b.lateGame) / 3;
    return avgA - avgB;
  });
  const bottomN = sorted.slice(0, Math.min(3, sorted.length));
  return bottomN[Math.floor(rand() * bottomN.length)];
}

export function generateHighlights(
  home: TeamSnapshot,
  away: TeamSnapshot,
  matchContext: Omit<MatchResult, 'highlights'>,
  random?: RandomFn,
): Highlight[] {
  const rand = random ?? Math.random;
  const highlights: Highlight[] = [];

  const winnerPlayers =
    matchContext.winnerId === home.id ? home.players : away.players;
  const loserPlayers =
    matchContext.winnerId === home.id ? away.players : home.players;

  // Detect upset: weaker team won
  const isUpset =
    (matchContext.winnerId === home.id && matchContext.homeWinProbability < 0.5) ||
    (matchContext.winnerId === away.id && matchContext.homeWinProbability > 0.5);

  // Total 3-5 highlights (including negative if upset)
  const totalCount = 3 + Math.floor(rand() * 3); // 3, 4 or 5
  const positiveCount = isUpset ? totalCount - 1 : totalCount;

  const phases: ('early' | 'mid' | 'late')[] = ['early', 'mid', 'late'];

  for (let i = 0; i < positiveCount; i++) {
    const phase = phases[Math.floor(rand() * phases.length)];
    // MVP from winner team more often (70%)
    const mvpPool = rand() < 0.7 ? winnerPlayers : [...winnerPlayers, ...loserPlayers];
    const mvp = pickMvpForPhase(mvpPool, phase, rand);

    const templates = TEMPLATES[phase];
    const template = templates[Math.floor(rand() * templates.length)];

    highlights.push({
      phase,
      text: template.replace('{player}', mvp.nickname),
      mvpPlayerId: mvp.id,
    });
  }

  // Add negative highlight if upset
  if (isUpset) {
    const negativeMvp = pickNegativeMvp(loserPlayers, rand);
    const negTemplates = TEMPLATES.negative;
    const template = negTemplates[Math.floor(rand() * negTemplates.length)];

    highlights.push({
      phase: 'negative',
      text: template.replace('{player}', negativeMvp.nickname),
      mvpPlayerId: negativeMvp.id,
    });
  }

  return highlights;
}
