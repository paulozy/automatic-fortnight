import { describe, it, expect } from 'vitest';
import type { PlayerSnapshot, TeamSnapshot, MatchResult } from '../src/types.js';
import { generateHighlights } from '../src/highlights.js';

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

function createMatchContext(
  home: TeamSnapshot,
  away: TeamSnapshot,
  homeWins: boolean,
  probability = 0.5,
): Omit<MatchResult, 'highlights'> {
  return {
    winnerId: homeWins ? home.id : away.id,
    loserId: homeWins ? away.id : home.id,
    scoreHome: homeWins ? 1 : 0,
    scoreAway: homeWins ? 0 : 1,
    homeWinProbability: probability,
    playerPerformances: [],
  };
}

// ─── Tests ────────────────────────────────────────────────────────────

describe('generateHighlights', () => {
  const home = createTeam({
    id: 'home',
    players: [
      createPlayer({ id: 'h1', nickname: 'Robo', position: 'top', earlyGame: 72 }),
      createPlayer({ id: 'h2', nickname: 'Croc', position: 'jungle', earlyGame: 78 }),
      createPlayer({ id: 'h3', nickname: 'tinowns', position: 'mid', midGame: 78 }),
      createPlayer({ id: 'h4', nickname: 'Route', position: 'adc', lateGame: 82 }),
      createPlayer({ id: 'h5', nickname: 'Csjn', position: 'support' }),
    ],
  });

  const away = createTeam({
    id: 'away',
    players: [
      createPlayer({ id: 'a1', nickname: 'Wizer', position: 'top' }),
      createPlayer({ id: 'a2', nickname: 'CarioK', position: 'jungle' }),
      createPlayer({ id: 'a3', nickname: 'dyNquedo', position: 'mid' }),
      createPlayer({ id: 'a4', nickname: 'Titan', position: 'adc' }),
      createPlayer({ id: 'a5', nickname: 'Kuri', position: 'support' }),
    ],
  });

  it('generates between 3 and 5 highlights per match', () => {
    for (let i = 0; i < 50; i++) {
      const context = createMatchContext(home, away, true, 0.6);
      const highlights = generateHighlights(home, away, context, seededRandom(i));
      expect(highlights.length).toBeGreaterThanOrEqual(3);
      expect(highlights.length).toBeLessThanOrEqual(5);
    }
  });

  it('each highlight has a valid phase', () => {
    const context = createMatchContext(home, away, true, 0.6);
    const highlights = generateHighlights(home, away, context, seededRandom());

    for (const h of highlights) {
      expect(['early', 'mid', 'late', 'negative']).toContain(h.phase);
    }
  });

  it('mvpPlayerId is a valid player from the match', () => {
    const allPlayerIds = [...home.players, ...away.players].map((p) => p.id);
    const context = createMatchContext(home, away, true, 0.6);
    const highlights = generateHighlights(home, away, context, seededRandom());

    for (const h of highlights) {
      if (h.mvpPlayerId) {
        expect(allPlayerIds).toContain(h.mvpPlayerId);
      }
    }
  });

  it('highlight text contains the MVP nickname', () => {
    const allPlayers = [...home.players, ...away.players];
    const context = createMatchContext(home, away, true, 0.6);
    const highlights = generateHighlights(home, away, context, seededRandom());

    for (const h of highlights) {
      if (h.mvpPlayerId) {
        const mvpPlayer = allPlayers.find((p) => p.id === h.mvpPlayerId);
        expect(mvpPlayer).toBeDefined();
        expect(h.text).toContain(mvpPlayer!.nickname);
      }
    }
  });

  it('generates at least 1 negative highlight on upset', () => {
    // Upset: away wins but home had higher probability
    const upsetContext = createMatchContext(home, away, false, 0.7);
    let foundNegative = false;

    for (let i = 0; i < 20; i++) {
      const highlights = generateHighlights(home, away, upsetContext, seededRandom(i));
      if (highlights.some((h) => h.phase === 'negative')) {
        foundNegative = true;
        break;
      }
    }
    expect(foundNegative).toBe(true);
  });

  it('upset always includes a negative highlight', () => {
    const upsetContext = createMatchContext(home, away, false, 0.7);

    for (let i = 0; i < 30; i++) {
      const highlights = generateHighlights(home, away, upsetContext, seededRandom(i));
      const negatives = highlights.filter((h) => h.phase === 'negative');
      expect(negatives.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('non-upset does not generate negative highlights', () => {
    // Home wins and had higher probability — not an upset
    const normalContext = createMatchContext(home, away, true, 0.6);

    for (let i = 0; i < 30; i++) {
      const highlights = generateHighlights(home, away, normalContext, seededRandom(i));
      const negatives = highlights.filter((h) => h.phase === 'negative');
      expect(negatives.length).toBe(0);
    }
  });
});
