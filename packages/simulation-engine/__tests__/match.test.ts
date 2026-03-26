import { describe, it, expect } from 'vitest';
import type { PlayerSnapshot, TeamSnapshot } from '../src/types.js';
import {
  POSITION_WEIGHTS,
  baseScore,
  effectiveScore,
  teamStrength,
  simulateMatch,
  simulateSeries,
} from '../src/match.js';

// ─── Helpers ──────────────────────────────────────────────────────────

function seededRandom(seed = 42): () => number {
  let s = ((seed % 2147483646) + 2147483646) % 2147483646 + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createPlayer(overrides: Partial<PlayerSnapshot> = {}): PlayerSnapshot {
  return {
    id: 'player-1',
    nickname: 'TestPlayer',
    position: 'mid',
    earlyGame: 70,
    midGame: 70,
    lateGame: 70,
    consistency: 70,
    adaptation: 70,
    mentality: 70,
    leadership: 70,
    coachability: 70,
    lanExperience: 50,
    form: 5,
    morale: 5,
    fatigue: 0,
    xp: 0,
    ...overrides,
  };
}

function createTeam(overrides: Partial<TeamSnapshot> = {}): TeamSnapshot {
  return {
    id: 'team-1',
    name: 'Test Team',
    gameStyle: 'balanced',
    synergy: 5,
    monthsTogether: 3,
    players: [
      createPlayer({ id: 'p1', nickname: 'Top', position: 'top' }),
      createPlayer({ id: 'p2', nickname: 'Jungle', position: 'jungle' }),
      createPlayer({ id: 'p3', nickname: 'Mid', position: 'mid' }),
      createPlayer({ id: 'p4', nickname: 'Adc', position: 'adc' }),
      createPlayer({ id: 'p5', nickname: 'Support', position: 'support' }),
    ],
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────

describe('POSITION_WEIGHTS', () => {
  it('should sum to 1.0', () => {
    const sum = Object.values(POSITION_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0);
  });
});

describe('baseScore', () => {
  it('returns value between 0 and 100', () => {
    const player = createPlayer();
    const score = baseScore(player);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('with all attributes equal returns that value', () => {
    const player = createPlayer({
      earlyGame: 60,
      midGame: 60,
      lateGame: 60,
      consistency: 60,
      adaptation: 60,
    });
    expect(baseScore(player)).toBeCloseTo(60);
  });

  it('weights midGame more heavily (0.30)', () => {
    const playerHighMid = createPlayer({ midGame: 90 });
    const playerHighEarly = createPlayer({ earlyGame: 90 });
    expect(baseScore(playerHighMid)).toBeGreaterThan(baseScore(playerHighEarly));
  });

  it('returns 0 when all attributes are 0', () => {
    const player = createPlayer({
      earlyGame: 0,
      midGame: 0,
      lateGame: 0,
      consistency: 0,
      adaptation: 0,
    });
    expect(baseScore(player)).toBe(0);
  });

  it('returns 100 when all attributes are 100', () => {
    const player = createPlayer({
      earlyGame: 100,
      midGame: 100,
      lateGame: 100,
      consistency: 100,
      adaptation: 100,
    });
    expect(baseScore(player)).toBe(100);
  });
});

describe('effectiveScore', () => {
  it('with neutral state (form 5, morale 5, fatigue 0) equals baseScore', () => {
    const player = createPlayer({ form: 5, morale: 5, fatigue: 0 });
    expect(effectiveScore(player)).toBeCloseTo(baseScore(player));
  });

  it('form 10 produces higher score than form 1', () => {
    const highForm = createPlayer({ form: 10 });
    const lowForm = createPlayer({ form: 1 });
    expect(effectiveScore(highForm)).toBeGreaterThan(effectiveScore(lowForm));
  });

  it('high morale produces higher score than low morale', () => {
    const highMorale = createPlayer({ morale: 10 });
    const lowMorale = createPlayer({ morale: 1 });
    expect(effectiveScore(highMorale)).toBeGreaterThan(effectiveScore(lowMorale));
  });

  it('fatigue 10 reduces score significantly', () => {
    const rested = createPlayer({ fatigue: 0 });
    const tired = createPlayer({ fatigue: 10 });
    const diff = effectiveScore(rested) - effectiveScore(tired);
    expect(diff).toBeGreaterThan(5); // at least 5 point difference
  });

  it('result is always between 1 and 100', () => {
    // Worst case: low attributes + bad state
    const worst = createPlayer({
      earlyGame: 1,
      midGame: 1,
      lateGame: 1,
      consistency: 1,
      adaptation: 1,
      form: 1,
      morale: 1,
      fatigue: 10,
    });
    expect(effectiveScore(worst)).toBeGreaterThanOrEqual(1);

    // Best case: max attributes + best state
    const best = createPlayer({
      earlyGame: 100,
      midGame: 100,
      lateGame: 100,
      consistency: 100,
      adaptation: 100,
      form: 10,
      morale: 10,
      fatigue: 0,
    });
    expect(effectiveScore(best)).toBeLessThanOrEqual(100);
  });
});

describe('teamStrength', () => {
  it('returns a positive number', () => {
    const team = createTeam();
    const rand = seededRandom();
    expect(teamStrength(team, rand)).toBeGreaterThan(0);
  });

  it('higher synergy produces higher strength (on average)', () => {
    const rand1 = () => 0.5; // no variance
    const lowSynergy = createTeam({ synergy: 0 });
    const highSynergy = createTeam({ synergy: 15 });
    expect(teamStrength(highSynergy, rand1)).toBeGreaterThan(
      teamStrength(lowSynergy, rand1),
    );
  });

  it('variance affects result', () => {
    const team = createTeam();
    const lowRand = () => 0.0;  // minimum variance
    const highRand = () => 1.0; // maximum variance
    const low = teamStrength(team, lowRand);
    const high = teamStrength(team, highRand);
    expect(high).toBeGreaterThan(low);
  });
});

describe('simulateMatch', () => {
  it('returns a valid MatchResult', () => {
    const home = createTeam({ id: 'home' });
    const away = createTeam({ id: 'away', name: 'Away Team' });
    const rand = seededRandom();
    const result = simulateMatch(home, away, rand);

    expect(result.winnerId).toBeDefined();
    expect(result.loserId).toBeDefined();
    expect([home.id, away.id]).toContain(result.winnerId);
    expect([home.id, away.id]).toContain(result.loserId);
    expect(result.winnerId).not.toBe(result.loserId);
    expect(result.highlights).toBeDefined();
    expect(result.playerPerformances).toHaveLength(10);
  });

  it('scores are always 1-0 or 0-1', () => {
    const home = createTeam({ id: 'home' });
    const away = createTeam({ id: 'away' });
    const rand = seededRandom();

    for (let i = 0; i < 50; i++) {
      const result = simulateMatch(home, away, seededRandom(i));
      expect(result.scoreHome + result.scoreAway).toBe(1);
      expect([0, 1]).toContain(result.scoreHome);
      expect([0, 1]).toContain(result.scoreAway);
    }
  });

  it('with equal teams, probability is approximately 50%', () => {
    const home = createTeam({ id: 'home', synergy: 0 });
    const away = createTeam({ id: 'away', synergy: 0 });
    // Use fixed variance to isolate probability calculation
    const fixedRand = () => 0.5;
    const result = simulateMatch(home, away, fixedRand);
    expect(result.homeWinProbability).toBeCloseTo(0.5, 1);
  });

  it('stronger team has > 70% probability', () => {
    const strong = createTeam({
      id: 'strong',
      synergy: 12,
      players: [
        createPlayer({ id: 's1', position: 'top', earlyGame: 90, midGame: 90, lateGame: 90, consistency: 90, adaptation: 90 }),
        createPlayer({ id: 's2', position: 'jungle', earlyGame: 90, midGame: 90, lateGame: 90, consistency: 90, adaptation: 90 }),
        createPlayer({ id: 's3', position: 'mid', earlyGame: 90, midGame: 90, lateGame: 90, consistency: 90, adaptation: 90 }),
        createPlayer({ id: 's4', position: 'adc', earlyGame: 90, midGame: 90, lateGame: 90, consistency: 90, adaptation: 90 }),
        createPlayer({ id: 's5', position: 'support', earlyGame: 90, midGame: 90, lateGame: 90, consistency: 90, adaptation: 90 }),
      ],
    });
    const weak = createTeam({
      id: 'weak',
      synergy: 0,
      players: [
        createPlayer({ id: 'w1', position: 'top', earlyGame: 40, midGame: 40, lateGame: 40, consistency: 40, adaptation: 40 }),
        createPlayer({ id: 'w2', position: 'jungle', earlyGame: 40, midGame: 40, lateGame: 40, consistency: 40, adaptation: 40 }),
        createPlayer({ id: 'w3', position: 'mid', earlyGame: 40, midGame: 40, lateGame: 40, consistency: 40, adaptation: 40 }),
        createPlayer({ id: 'w4', position: 'adc', earlyGame: 40, midGame: 40, lateGame: 40, consistency: 40, adaptation: 40 }),
        createPlayer({ id: 'w5', position: 'support', earlyGame: 40, midGame: 40, lateGame: 40, consistency: 40, adaptation: 40 }),
      ],
    });

    // Use no variance to get clean probability
    const fixedRand = () => 0.5;
    const result = simulateMatch(strong, weak, fixedRand);
    expect(result.homeWinProbability).toBeGreaterThan(0.7);
  });

  it('weaker team eventually wins (upsets happen)', () => {
    const strong = createTeam({
      id: 'strong',
      players: [
        createPlayer({ id: 's1', position: 'top', earlyGame: 85, midGame: 85, lateGame: 85 }),
        createPlayer({ id: 's2', position: 'jungle', earlyGame: 85, midGame: 85, lateGame: 85 }),
        createPlayer({ id: 's3', position: 'mid', earlyGame: 85, midGame: 85, lateGame: 85 }),
        createPlayer({ id: 's4', position: 'adc', earlyGame: 85, midGame: 85, lateGame: 85 }),
        createPlayer({ id: 's5', position: 'support', earlyGame: 85, midGame: 85, lateGame: 85 }),
      ],
    });
    const weak = createTeam({
      id: 'weak',
      players: [
        createPlayer({ id: 'w1', position: 'top', earlyGame: 55, midGame: 55, lateGame: 55 }),
        createPlayer({ id: 'w2', position: 'jungle', earlyGame: 55, midGame: 55, lateGame: 55 }),
        createPlayer({ id: 'w3', position: 'mid', earlyGame: 55, midGame: 55, lateGame: 55 }),
        createPlayer({ id: 'w4', position: 'adc', earlyGame: 55, midGame: 55, lateGame: 55 }),
        createPlayer({ id: 'w5', position: 'support', earlyGame: 55, midGame: 55, lateGame: 55 }),
      ],
    });

    let weakWins = 0;
    const runs = 200;
    for (let i = 0; i < runs; i++) {
      const result = simulateMatch(strong, weak, seededRandom(i));
      if (result.winnerId === 'weak') weakWins++;
    }
    // Weak team should win at least some games (upsets)
    expect(weakWins).toBeGreaterThan(0);
    // But not more than the strong team
    expect(weakWins).toBeLessThan(runs / 2);
  });

  it('playerPerformances contain valid phases', () => {
    const home = createTeam({ id: 'home' });
    const away = createTeam({ id: 'away' });
    const result = simulateMatch(home, away, seededRandom());

    for (const perf of result.playerPerformances) {
      expect(['early', 'mid', 'late']).toContain(perf.phase);
      expect(perf.effectiveScore).toBeGreaterThanOrEqual(1);
      expect(perf.effectiveScore).toBeLessThanOrEqual(100);
    }
  });
});

describe('simulateSeries', () => {
  const home = createTeam({ id: 'home' });
  const away = createTeam({ id: 'away', name: 'Away Team' });

  it('MD3: winner has exactly 2 wins', () => {
    const result = simulateSeries(home, away, 3, seededRandom());
    const winnerScore = result.winnerId === home.id ? result.scoreHome : result.scoreAway;
    expect(winnerScore).toBe(2);
  });

  it('MD5: winner has exactly 3 wins', () => {
    const result = simulateSeries(home, away, 5, seededRandom());
    const winnerScore = result.winnerId === home.id ? result.scoreHome : result.scoreAway;
    expect(winnerScore).toBe(3);
  });

  it('MD3: loser has 0 or 1 wins', () => {
    for (let i = 0; i < 30; i++) {
      const result = simulateSeries(home, away, 3, seededRandom(i));
      const loserScore = result.loserId === home.id ? result.scoreHome : result.scoreAway;
      expect(loserScore).toBeGreaterThanOrEqual(0);
      expect(loserScore).toBeLessThanOrEqual(1);
    }
  });

  it('MD5: loser has 0, 1 or 2 wins', () => {
    for (let i = 0; i < 30; i++) {
      const result = simulateSeries(home, away, 5, seededRandom(i));
      const loserScore = result.loserId === home.id ? result.scoreHome : result.scoreAway;
      expect(loserScore).toBeGreaterThanOrEqual(0);
      expect(loserScore).toBeLessThanOrEqual(2);
    }
  });

  it('MD3: plays 2 or 3 games', () => {
    for (let i = 0; i < 30; i++) {
      const result = simulateSeries(home, away, 3, seededRandom(i));
      expect(result.games.length).toBeGreaterThanOrEqual(2);
      expect(result.games.length).toBeLessThanOrEqual(3);
    }
  });

  it('MD5: plays 3 to 5 games', () => {
    for (let i = 0; i < 30; i++) {
      const result = simulateSeries(home, away, 5, seededRandom(i));
      expect(result.games.length).toBeGreaterThanOrEqual(3);
      expect(result.games.length).toBeLessThanOrEqual(5);
    }
  });

  it('scoreHome + scoreAway equals total games played', () => {
    const result = simulateSeries(home, away, 5, seededRandom());
    expect(result.scoreHome + result.scoreAway).toBe(result.games.length);
  });

  it('series stops immediately when winner is decided', () => {
    // A 3-0 sweep should have exactly 3 games, not 4 or 5
    for (let i = 0; i < 50; i++) {
      const result = simulateSeries(home, away, 5, seededRandom(i));
      const maxWins = Math.max(result.scoreHome, result.scoreAway);
      expect(maxWins).toBe(3); // winner always has exactly 3
    }
  });

  it('highlights are combined from all games', () => {
    const result = simulateSeries(home, away, 5, seededRandom());
    const totalGameHighlights = result.games.reduce((sum, g) => sum + g.highlights.length, 0);
    expect(result.highlights.length).toBe(totalGameHighlights);
  });

  it('winnerId and loserId are consistent with scores', () => {
    const result = simulateSeries(home, away, 5, seededRandom());
    if (result.winnerId === home.id) {
      expect(result.scoreHome).toBeGreaterThan(result.scoreAway);
    } else {
      expect(result.scoreAway).toBeGreaterThan(result.scoreHome);
    }
  });
});
