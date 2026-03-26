import { describe, it, expect } from 'vitest';
import {
  calculatePrestigeLevel,
  LEAGUE_PLACEMENT_XP,
  TOURNAMENT_POSITION_XP,
  PRESTIGE_THRESHOLDS,
} from '../jobs/helpers/prestige.js';

describe('calculatePrestigeLevel', () => {
  it('returns 1 for 0 XP', () => {
    expect(calculatePrestigeLevel(0)).toBe(1);
  });

  it('returns 2 for 500 XP', () => {
    expect(calculatePrestigeLevel(500)).toBe(2);
  });

  it('returns 2 for 1199 XP', () => {
    expect(calculatePrestigeLevel(1199)).toBe(2);
  });

  it('returns 3 for 1200 XP', () => {
    expect(calculatePrestigeLevel(1200)).toBe(3);
  });

  it('returns 10 for 15000 XP', () => {
    expect(calculatePrestigeLevel(15000)).toBe(10);
  });

  it('returns 10 for 99999 XP', () => {
    expect(calculatePrestigeLevel(99999)).toBe(10);
  });
});

describe('LEAGUE_PLACEMENT_XP', () => {
  it('covers positions 1 through 10', () => {
    for (let i = 1; i <= 10; i++) {
      expect(LEAGUE_PLACEMENT_XP[i]).toBeDefined();
      expect(LEAGUE_PLACEMENT_XP[i]).toBeGreaterThan(0);
    }
  });

  it('1st place gives more XP than 10th', () => {
    expect(LEAGUE_PLACEMENT_XP[1]).toBeGreaterThan(LEAGUE_PLACEMENT_XP[10]);
  });
});

describe('TOURNAMENT_POSITION_XP', () => {
  it('covers all tournament types', () => {
    expect(TOURNAMENT_POSITION_XP['Worlds']).toBeDefined();
    expect(TOURNAMENT_POSITION_XP['MSI']).toBeDefined();
    expect(TOURNAMENT_POSITION_XP['First Stand']).toBeDefined();
    expect(TOURNAMENT_POSITION_XP['Regional Cup']).toBeDefined();
  });

  it('Worlds 1st gives more than MSI 1st', () => {
    expect(TOURNAMENT_POSITION_XP['Worlds'][1]).toBeGreaterThan(
      TOURNAMENT_POSITION_XP['MSI'][1],
    );
  });
});

describe('PRESTIGE_THRESHOLDS', () => {
  it('has 10 levels', () => {
    expect(PRESTIGE_THRESHOLDS).toHaveLength(10);
  });

  it('XP thresholds are in ascending order', () => {
    for (let i = 1; i < PRESTIGE_THRESHOLDS.length; i++) {
      expect(PRESTIGE_THRESHOLDS[i].xp).toBeGreaterThan(PRESTIGE_THRESHOLDS[i - 1].xp);
    }
  });
});
