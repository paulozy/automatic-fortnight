import type { PlayerSnapshot, PlayerStateUpdate, RandomFn } from './types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function updatePlayerStates(
  players: PlayerSnapshot[],
  won: boolean,
  streak: number, // positive = win streak, negative = loss streak
  random?: RandomFn,
): PlayerStateUpdate[] {
  const rand = random ?? Math.random;

  return players.map((player) => {
    let moraleDelta = won ? 1 : -1;
    const fatigueDelta = 1;
    let formDelta = 0;
    let xpGained = won
      ? Math.floor(10 + rand() * 11) // 10-20
      : Math.floor(5 + rand() * 6);  // 5-10

    // Win streak >= 3: form goes to 8-10, extra morale and xp
    if (streak >= 3) {
      moraleDelta += 2;
      const targetForm = Math.floor(8 + rand() * 3); // 8, 9 or 10
      formDelta = targetForm - player.form;
      xpGained += 10;
    }

    // Loss streak >= 3 (streak <= -3): form drops to 2-4, extra morale penalty
    if (streak <= -3) {
      moraleDelta -= 2;
      const targetForm = Math.floor(2 + rand() * 3); // 2, 3 or 4
      formDelta = targetForm - player.form;
    }

    // Clamp: ensure resulting values stay within bounds
    const newMorale = clamp(player.morale + moraleDelta, 1, 10);
    const newFatigue = clamp(player.fatigue + fatigueDelta, 0, 10);
    const newForm = clamp(player.form + formDelta, 1, 10);

    return {
      playerId: player.id,
      formDelta: newForm - player.form,
      moraleDelta: newMorale - player.morale,
      fatigueDelta: newFatigue - player.fatigue,
      xpGained,
    };
  });
}

export function resetFatigueBetweenRounds(
  players: PlayerSnapshot[],
): PlayerStateUpdate[] {
  return players.map((player) => {
    const newFatigue = clamp(player.fatigue - 2, 0, 10);
    return {
      playerId: player.id,
      formDelta: 0,
      moraleDelta: 0,
      fatigueDelta: newFatigue - player.fatigue,
      xpGained: 0,
    };
  });
}

export function applyStateUpdate(
  player: PlayerSnapshot,
  update: PlayerStateUpdate,
): PlayerSnapshot {
  return {
    ...player,
    form: clamp(player.form + update.formDelta, 1, 10),
    morale: clamp(player.morale + update.moraleDelta, 1, 10),
    fatigue: clamp(player.fatigue + update.fatigueDelta, 0, 10),
    xp: Math.max(0, player.xp + update.xpGained),
  };
}
