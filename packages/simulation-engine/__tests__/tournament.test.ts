import { describe, it, expect } from 'vitest';
import type { PlayerSnapshot, TeamSnapshot, TournamentInput } from '../src/types.js';
import {
  simulateTournament,
  runGroupStage,
  runKnockoutStage,
} from '../src/tournament.js';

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

function createTeam(id: string, name: string): TeamSnapshot {
  return {
    id,
    name,
    gameStyle: 'balanced',
    synergy: 5,
    monthsTogether: 3,
    players: [
      createPlayer({ id: `${id}-p1`, nickname: `${name}-Top`, position: 'top' }),
      createPlayer({ id: `${id}-p2`, nickname: `${name}-Jg`, position: 'jungle' }),
      createPlayer({ id: `${id}-p3`, nickname: `${name}-Mid`, position: 'mid' }),
      createPlayer({ id: `${id}-p4`, nickname: `${name}-Adc`, position: 'adc' }),
      createPlayer({ id: `${id}-p5`, nickname: `${name}-Sup`, position: 'support' }),
    ],
  };
}

function createTeams(count: number): TeamSnapshot[] {
  return Array.from({ length: count }, (_, i) =>
    createTeam(`team-${i + 1}`, `Team ${i + 1}`),
  );
}

// ─── Tests ────────────────────────────────────────────────────────────

describe('runGroupStage', () => {
  it('round robin with 4 teams in 1 group generates 6 matches', () => {
    const teams = createTeams(4);
    const { matches } = runGroupStage([teams], seededRandom());
    // C(4,2) = 6 matches
    expect(matches).toHaveLength(6);
  });

  it('8 teams in 2 groups generates correct number of matches', () => {
    const teams = createTeams(8);
    const group1 = teams.slice(0, 4);
    const group2 = teams.slice(4, 8);
    const { matches } = runGroupStage([group1, group2], seededRandom());
    // C(4,2) * 2 = 12 matches
    expect(matches).toHaveLength(12);
  });

  it('standings are sorted by wins descending', () => {
    const teams = createTeams(4);
    const { standings } = runGroupStage([teams], seededRandom());

    const groupStanding = standings[0];
    for (let i = 0; i < groupStanding.length - 1; i++) {
      expect(groupStanding[i].wins).toBeGreaterThanOrEqual(groupStanding[i + 1].wins);
    }
  });

  it('all matches have stage "groups"', () => {
    const teams = createTeams(4);
    const { matches } = runGroupStage([teams], seededRandom());
    for (const m of matches) {
      expect(m.stage).toBe('groups');
    }
  });

  it('total wins + losses equals total matches * 2', () => {
    const teams = createTeams(4);
    const { standings, matches } = runGroupStage([teams], seededRandom());
    const totalWins = standings[0].reduce((sum, s) => sum + s.wins, 0);
    const totalLosses = standings[0].reduce((sum, s) => sum + s.losses, 0);
    expect(totalWins).toBe(matches.length);
    expect(totalLosses).toBe(matches.length);
  });
});

describe('runKnockoutStage', () => {
  it('4 teams generates 3 matches (semis + final)', () => {
    const teams = createTeams(4);
    const { matches } = runKnockoutStage(teams, seededRandom());
    expect(matches).toHaveLength(3);
  });

  it('8 teams generates 7 matches (QF + SF + F)', () => {
    const teams = createTeams(8);
    const { matches } = runKnockoutStage(teams, seededRandom());
    expect(matches).toHaveLength(7);
  });

  it('4 teams: stages are semifinals and final', () => {
    const teams = createTeams(4);
    const { matches } = runKnockoutStage(teams, seededRandom());
    const stages = matches.map((m) => m.stage);
    expect(stages.filter((s) => s === 'semifinals')).toHaveLength(2);
    expect(stages.filter((s) => s === 'final')).toHaveLength(1);
  });

  it('all teams receive unique final positions', () => {
    const teams = createTeams(4);
    const { finalStandings } = runKnockoutStage(teams, seededRandom());

    expect(finalStandings).toHaveLength(4);
    const positions = finalStandings.map((s) => s.position);
    const uniquePositions = new Set(positions);
    expect(uniquePositions.size).toBe(4);
  });

  it('winner gets position 1', () => {
    const teams = createTeams(4);
    const { finalStandings } = runKnockoutStage(teams, seededRandom());
    expect(finalStandings.find((s) => s.position === 1)).toBeDefined();
  });

  it('positions are 1 through N', () => {
    const teams = createTeams(8);
    const { finalStandings } = runKnockoutStage(teams, seededRandom());
    const positions = finalStandings.map((s) => s.position).sort((a, b) => a - b);
    expect(positions).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('simulateTournament', () => {
  it('single_elimination with 4 teams generates 3 matches', () => {
    const input: TournamentInput = {
      teams: createTeams(4),
      format: 'single_elimination',
    };
    const result = simulateTournament(input, seededRandom());
    expect(result.matches).toHaveLength(3);
    expect(result.finalStandings).toHaveLength(4);
  });

  it('groups_then_knockout with 8 teams generates correct results', () => {
    const input: TournamentInput = {
      teams: createTeams(8),
      format: 'groups_then_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    };
    const result = simulateTournament(input, seededRandom());

    // Group stage: 2 groups × C(4,2) = 12 matches
    // Knockout: 4 teams → 3 matches (semis + final)
    expect(result.matches).toHaveLength(15);

    // All 8 teams have final standings
    expect(result.finalStandings).toHaveLength(8);
  });

  it('all teams receive finalPosition in groups_then_knockout', () => {
    const teams = createTeams(8);
    const input: TournamentInput = {
      teams,
      format: 'groups_then_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    };
    const result = simulateTournament(input, seededRandom());

    const teamIds = teams.map((t) => t.id);
    const standingIds = result.finalStandings.map((s) => s.teamId);

    // Every team should appear in standings
    for (const id of teamIds) {
      expect(standingIds).toContain(id);
    }
  });

  it('positions range from 1 to N', () => {
    const input: TournamentInput = {
      teams: createTeams(8),
      format: 'groups_then_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    };
    const result = simulateTournament(input, seededRandom());
    const positions = result.finalStandings.map((s) => s.position).sort((a, b) => a - b);

    expect(positions[0]).toBe(1);
    expect(positions[positions.length - 1]).toBe(8);
  });

  it('single_elimination with 8 teams generates 7 matches', () => {
    const input: TournamentInput = {
      teams: createTeams(8),
      format: 'single_elimination',
    };
    const result = simulateTournament(input, seededRandom());
    expect(result.matches).toHaveLength(7);
    expect(result.finalStandings).toHaveLength(8);
  });

  it('all tournament matches are MD5 series', () => {
    const input: TournamentInput = {
      teams: createTeams(8),
      format: 'groups_then_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    };
    const result = simulateTournament(input, seededRandom());

    for (const match of result.matches) {
      const winnerScore = Math.max(match.scoreA, match.scoreB);
      const loserScore = Math.min(match.scoreA, match.scoreB);
      // Winner always has 3 wins in MD5
      expect(winnerScore).toBe(3);
      // Loser has 0, 1 or 2
      expect(loserScore).toBeGreaterThanOrEqual(0);
      expect(loserScore).toBeLessThanOrEqual(2);
      // Total games = 3 to 5
      expect(match.scoreA + match.scoreB).toBeGreaterThanOrEqual(3);
      expect(match.scoreA + match.scoreB).toBeLessThanOrEqual(5);
    }
  });

  it('knockout stages have correct stage labels', () => {
    const input: TournamentInput = {
      teams: createTeams(8),
      format: 'groups_then_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    };
    const result = simulateTournament(input, seededRandom());

    const stages = result.matches.map((m) => m.stage);
    expect(stages.filter((s) => s === 'groups').length).toBe(12);
    expect(stages.filter((s) => s === 'semifinals').length).toBe(2);
    expect(stages.filter((s) => s === 'final').length).toBe(1);
  });
});
