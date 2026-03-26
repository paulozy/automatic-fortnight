import { describe, it, expect } from 'vitest';
import { generateRoundRobin, distributeMatches } from '../jobs/generate-calendar.js';

describe('generateRoundRobin', () => {
  it('generates 45 fixtures for 10 teams', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    expect(fixtures).toHaveLength(45); // 10*9/2
  });

  it('generates 15 fixtures for 6 teams', () => {
    const teamIds = Array.from({ length: 6 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    expect(fixtures).toHaveLength(15); // 6*5/2
  });

  it('no team plays against itself', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    for (const [home, away] of fixtures) {
      expect(home).not.toBe(away);
    }
  });

  it('all fixtures are unique', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    const keys = fixtures.map(([a, b]) => [a, b].sort().join('-'));
    const uniqueKeys = new Set(keys);
    expect(uniqueKeys.size).toBe(fixtures.length);
  });

  it('every team plays against every other team exactly once', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    const matchups = new Map<string, Set<string>>();

    for (const id of teamIds) {
      matchups.set(id, new Set());
    }

    for (const [home, away] of fixtures) {
      matchups.get(home)!.add(away);
      matchups.get(away)!.add(home);
    }

    for (const id of teamIds) {
      expect(matchups.get(id)!.size).toBe(9); // plays against 9 other teams
    }
  });
});

describe('distributeMatches', () => {
  it('distributes all fixtures within the day range', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    const matches = distributeMatches(fixtures, 6, 45, 5);

    expect(matches).toHaveLength(45);
    for (const match of matches) {
      expect(match.scheduledDay).toBeGreaterThanOrEqual(6);
      expect(match.scheduledDay).toBeLessThanOrEqual(45);
    }
  });

  it('each day has at most matchesPerDay matches', () => {
    const teamIds = Array.from({ length: 10 }, (_, i) => `team-${i}`);
    const fixtures = generateRoundRobin(teamIds);
    const matches = distributeMatches(fixtures, 6, 45, 5);

    const dayCount = new Map<number, number>();
    for (const match of matches) {
      dayCount.set(match.scheduledDay, (dayCount.get(match.scheduledDay) ?? 0) + 1);
    }

    for (const count of dayCount.values()) {
      expect(count).toBeLessThanOrEqual(5);
    }
  });
});
