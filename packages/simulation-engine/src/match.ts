import type { Position } from '@oesm/shared-types';
import type { PlayerSnapshot, TeamSnapshot, MatchResult, SeriesResult, PlayerPerformance, RandomFn } from './types.js';
import { generateHighlights } from './highlights.js';

export const POSITION_WEIGHTS: Record<Position, number> = {
  top: 0.18,
  jungle: 0.22,
  mid: 0.22,
  adc: 0.23,
  support: 0.15,
};

export function baseScore(player: PlayerSnapshot): number {
  return (
    player.earlyGame * 0.25 +
    player.midGame * 0.30 +
    player.lateGame * 0.25 +
    player.consistency * 0.10 +
    player.adaptation * 0.10
  );
}

export function effectiveScore(player: PlayerSnapshot): number {
  const base = baseScore(player);
  const formModifier = (player.form - 5) * 0.03;
  const moraleModifier = (player.morale - 5) * 0.02;
  const fatigueModifier = player.fatigue * -0.015;

  const score = base * (1 + formModifier + moraleModifier + fatigueModifier);
  return Math.max(1, Math.min(100, score));
}

export function teamStrength(team: TeamSnapshot, random?: RandomFn): number {
  const rand = random ?? Math.random;

  // 1. Weighted average of player effective scores by position
  let avgPlayerScore = 0;
  for (const player of team.players) {
    const weight = POSITION_WEIGHTS[player.position] ?? 0.20;
    avgPlayerScore += effectiveScore(player) * weight;
  }

  // 2. Synergy bonus (0-15 → 0% to 7.5%)
  const synergyBonus = team.synergy * 0.005;

  // 3. Mental bonus (average of mentality + leadership across team)
  const mentalSum = team.players.reduce((sum, p) => sum + p.mentality + p.leadership, 0);
  const mentalAvg = mentalSum / (team.players.length * 2) / 100;
  const mentalBonus = mentalAvg * 0.05;

  // 4. Small variance ±5%
  const variance = (rand() - 0.5) * 0.10;

  return avgPlayerScore * (1 + synergyBonus + mentalBonus) * (1 + variance);
}

export function simulateMatch(home: TeamSnapshot, away: TeamSnapshot, random?: RandomFn): MatchResult {
  const rand = random ?? Math.random;

  const sA = teamStrength(home, random);
  const sB = teamStrength(away, random);

  // Probability formula with exponent 1.8
  const pHome = Math.pow(sA, 1.8) / (Math.pow(sA, 1.8) + Math.pow(sB, 1.8));

  const homeWins = rand() < pHome;

  // Compute player performances
  const allPlayers = [...home.players, ...away.players];
  const playerPerformances: PlayerPerformance[] = allPlayers.map((p) => {
    const effScore = effectiveScore(p);
    const phases = [
      { phase: 'early' as const, value: p.earlyGame },
      { phase: 'mid' as const, value: p.midGame },
      { phase: 'late' as const, value: p.lateGame },
    ];
    const bestPhase = phases.reduce((a, b) => (a.value >= b.value ? a : b));
    return {
      playerId: p.id,
      effectiveScore: effScore,
      phase: bestPhase.phase,
    };
  });

  const winnerId = homeWins ? home.id : away.id;
  const loserId = homeWins ? away.id : home.id;

  const matchContext = {
    winnerId,
    loserId,
    scoreHome: homeWins ? 1 : 0,
    scoreAway: homeWins ? 0 : 1,
    homeWinProbability: pHome,
    playerPerformances,
  };

  const highlights = generateHighlights(home, away, matchContext, random);

  return { ...matchContext, highlights };
}

export function simulateSeries(
  home: TeamSnapshot,
  away: TeamSnapshot,
  bestOf: 3 | 5,
  random?: RandomFn,
): SeriesResult {
  const winsNeeded = Math.ceil(bestOf / 2); // 2 for MD3, 3 for MD5
  const games: MatchResult[] = [];
  let homeWins = 0;
  let awayWins = 0;

  while (homeWins < winsNeeded && awayWins < winsNeeded) {
    const game = simulateMatch(home, away, random);
    games.push(game);
    if (game.winnerId === home.id) {
      homeWins++;
    } else {
      awayWins++;
    }
  }

  const homeWon = homeWins > awayWins;
  const highlights = games.flatMap((g) => g.highlights);

  return {
    winnerId: homeWon ? home.id : away.id,
    loserId: homeWon ? away.id : home.id,
    scoreHome: homeWins,
    scoreAway: awayWins,
    games,
    highlights,
  };
}
