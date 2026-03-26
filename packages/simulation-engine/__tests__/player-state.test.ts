import { describe, it, expect } from 'vitest';
import type { PlayerSnapshot } from '../src/types.js';
import {
  updatePlayerStates,
  resetFatigueBetweenRounds,
  applyStateUpdate,
} from '../src/player-state.js';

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

// ─── Tests ────────────────────────────────────────────────────────────

describe('updatePlayerStates', () => {
  it('victory: morale goes up', () => {
    const players = [createPlayer({ morale: 5 })];
    const updates = updatePlayerStates(players, true, 1, seededRandom());
    expect(updates[0].moraleDelta).toBeGreaterThan(0);
  });

  it('victory: fatigue goes up', () => {
    const players = [createPlayer({ fatigue: 3 })];
    const updates = updatePlayerStates(players, true, 1, seededRandom());
    expect(updates[0].fatigueDelta).toBeGreaterThan(0);
  });

  it('victory: xp gained between 10-20', () => {
    const players = [createPlayer()];
    for (let i = 0; i < 30; i++) {
      const updates = updatePlayerStates(players, true, 1, seededRandom(i));
      expect(updates[0].xpGained).toBeGreaterThanOrEqual(10);
      expect(updates[0].xpGained).toBeLessThanOrEqual(20);
    }
  });

  it('defeat: morale goes down', () => {
    const players = [createPlayer({ morale: 5 })];
    const updates = updatePlayerStates(players, false, -1, seededRandom());
    expect(updates[0].moraleDelta).toBeLessThan(0);
  });

  it('defeat: fatigue still goes up', () => {
    const players = [createPlayer({ fatigue: 3 })];
    const updates = updatePlayerStates(players, false, -1, seededRandom());
    expect(updates[0].fatigueDelta).toBeGreaterThan(0);
  });

  it('defeat: xp gained between 5-10 (less than victory)', () => {
    const players = [createPlayer()];
    for (let i = 0; i < 30; i++) {
      const updates = updatePlayerStates(players, false, -1, seededRandom(i));
      expect(updates[0].xpGained).toBeGreaterThanOrEqual(5);
      expect(updates[0].xpGained).toBeLessThanOrEqual(10);
    }
  });

  it('win streak >= 3: form goes to 8-10', () => {
    const players = [createPlayer({ form: 5 })];
    for (let i = 0; i < 30; i++) {
      const updates = updatePlayerStates(players, true, 3, seededRandom(i));
      const newForm = players[0].form + updates[0].formDelta;
      expect(newForm).toBeGreaterThanOrEqual(8);
      expect(newForm).toBeLessThanOrEqual(10);
    }
  });

  it('win streak >= 3: extra morale bonus', () => {
    const players = [createPlayer({ morale: 5 })];
    const normalUpdates = updatePlayerStates(players, true, 1, seededRandom());
    const streakUpdates = updatePlayerStates(players, true, 3, seededRandom());
    expect(streakUpdates[0].moraleDelta).toBeGreaterThan(normalUpdates[0].moraleDelta);
  });

  it('win streak >= 3: extra xp bonus', () => {
    const players = [createPlayer()];
    const rand = seededRandom();
    const normalUpdates = updatePlayerStates(players, true, 1, rand);
    const rand2 = seededRandom();
    const streakUpdates = updatePlayerStates(players, true, 3, rand2);
    expect(streakUpdates[0].xpGained).toBeGreaterThan(normalUpdates[0].xpGained);
  });

  it('loss streak <= -3: form drops to 2-4', () => {
    const players = [createPlayer({ form: 7 })];
    for (let i = 0; i < 30; i++) {
      const updates = updatePlayerStates(players, false, -3, seededRandom(i));
      const newForm = players[0].form + updates[0].formDelta;
      expect(newForm).toBeGreaterThanOrEqual(2);
      expect(newForm).toBeLessThanOrEqual(4);
    }
  });

  it('loss streak <= -3: extra morale penalty', () => {
    const players = [createPlayer({ morale: 5 })];
    const normalUpdates = updatePlayerStates(players, false, -1, seededRandom());
    const streakUpdates = updatePlayerStates(players, false, -3, seededRandom());
    expect(streakUpdates[0].moraleDelta).toBeLessThan(normalUpdates[0].moraleDelta);
  });
});

describe('applyStateUpdate — clamp', () => {
  it('morale never exceeds 10', () => {
    const player = createPlayer({ morale: 10 });
    const update = { playerId: player.id, formDelta: 0, moraleDelta: 5, fatigueDelta: 0, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.morale).toBe(10);
  });

  it('morale never goes below 1', () => {
    const player = createPlayer({ morale: 1 });
    const update = { playerId: player.id, formDelta: 0, moraleDelta: -5, fatigueDelta: 0, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.morale).toBe(1);
  });

  it('fatigue never exceeds 10', () => {
    const player = createPlayer({ fatigue: 9 });
    const update = { playerId: player.id, formDelta: 0, moraleDelta: 0, fatigueDelta: 5, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.fatigue).toBe(10);
  });

  it('fatigue never goes below 0', () => {
    const player = createPlayer({ fatigue: 1 });
    const update = { playerId: player.id, formDelta: 0, moraleDelta: 0, fatigueDelta: -5, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.fatigue).toBe(0);
  });

  it('form never exceeds 10', () => {
    const player = createPlayer({ form: 9 });
    const update = { playerId: player.id, formDelta: 5, moraleDelta: 0, fatigueDelta: 0, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.form).toBe(10);
  });

  it('form never goes below 1', () => {
    const player = createPlayer({ form: 2 });
    const update = { playerId: player.id, formDelta: -5, moraleDelta: 0, fatigueDelta: 0, xpGained: 0 };
    const updated = applyStateUpdate(player, update);
    expect(updated.form).toBe(1);
  });

  it('xp never goes below 0', () => {
    const player = createPlayer({ xp: 5 });
    const update = { playerId: player.id, formDelta: 0, moraleDelta: 0, fatigueDelta: 0, xpGained: -10 };
    const updated = applyStateUpdate(player, update);
    expect(updated.xp).toBe(0);
  });
});

describe('resetFatigueBetweenRounds', () => {
  it('reduces fatigue by 2', () => {
    const players = [createPlayer({ fatigue: 6 })];
    const updates = resetFatigueBetweenRounds(players);
    expect(updates[0].fatigueDelta).toBe(-2);
  });

  it('does not reduce fatigue below 0', () => {
    const players = [createPlayer({ fatigue: 1 })];
    const updates = resetFatigueBetweenRounds(players);
    const newFatigue = players[0].fatigue + updates[0].fatigueDelta;
    expect(newFatigue).toBeGreaterThanOrEqual(0);
  });

  it('fatigue 0 stays at 0', () => {
    const players = [createPlayer({ fatigue: 0 })];
    const updates = resetFatigueBetweenRounds(players);
    expect(updates[0].fatigueDelta).toBe(0);
  });

  it('does not change form, morale or xp', () => {
    const players = [createPlayer({ fatigue: 5 })];
    const updates = resetFatigueBetweenRounds(players);
    expect(updates[0].formDelta).toBe(0);
    expect(updates[0].moraleDelta).toBe(0);
    expect(updates[0].xpGained).toBe(0);
  });
});
