import type { Job, Processor } from 'bullmq';
import type { PlayerSnapshot } from '@oesm/simulation-engine';
import type { Position } from '@oesm/shared-types';
import { updatePlayerStates } from '@oesm/simulation-engine';
import prisma from '../shared/prisma.js';

export interface UpdatePlayerStatesData {
  matchId: string;
  winnerId: string;
  loserId: string;
  homeTeamId: string;
  awayTeamId: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function buildPlayerSnapshot(player: {
  id: string;
  nickname: string;
  position: string;
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
  mentality: number;
  leadership: number;
  coachability: number;
  lanExperience: number;
  form: number;
  morale: number;
  fatigue: number;
  xp: number;
}): PlayerSnapshot {
  return {
    id: player.id,
    nickname: player.nickname,
    position: player.position as Position,
    earlyGame: player.earlyGame,
    midGame: player.midGame,
    lateGame: player.lateGame,
    consistency: player.consistency,
    adaptation: player.adaptation,
    mentality: player.mentality,
    leadership: player.leadership,
    coachability: player.coachability,
    lanExperience: player.lanExperience,
    form: player.form,
    morale: player.morale,
    fatigue: player.fatigue,
    xp: player.xp,
  };
}

async function calculateTeamStreak(teamId: string): Promise<number> {
  const recentMatches = await prisma.match.findMany({
    where: {
      status: 'finished',
      OR: [{ teamHomeId: teamId }, { teamAwayId: teamId }],
    },
    orderBy: { scheduledDay: 'desc' },
    take: 10,
  });

  let streak = 0;
  for (const match of recentMatches) {
    const isHome = match.teamHomeId === teamId;
    const teamScore = isHome ? (match.scoreHome ?? 0) : (match.scoreAway ?? 0);
    const opponentScore = isHome ? (match.scoreAway ?? 0) : (match.scoreHome ?? 0);
    const won = teamScore > opponentScore;

    if (streak === 0) {
      streak = won ? 1 : -1;
    } else if ((streak > 0 && won) || (streak < 0 && !won)) {
      streak += streak > 0 ? 1 : -1;
    } else {
      break;
    }
  }

  return streak;
}

export const processUpdatePlayerStates: Processor<UpdatePlayerStatesData> = async (
  job: Job<UpdatePlayerStatesData>,
) => {
  const { winnerId, homeTeamId, awayTeamId } = job.data;

  for (const teamId of [homeTeamId, awayTeamId]) {
    const won = teamId === winnerId;

    const players = await prisma.player.findMany({
      where: { teamId, isStarter: true },
    });

    const streak = await calculateTeamStreak(teamId);
    const snapshots = players.map(buildPlayerSnapshot);
    const updates = updatePlayerStates(snapshots, won, streak);

    for (const update of updates) {
      const player = players.find((p) => p.id === update.playerId);
      if (!player) continue;

      await prisma.player.update({
        where: { id: update.playerId },
        data: {
          form: clamp(player.form + update.formDelta, 1, 10),
          morale: clamp(player.morale + update.moraleDelta, 1, 10),
          fatigue: clamp(player.fatigue + update.fatigueDelta, 0, 10),
          xp: Math.max(0, player.xp + update.xpGained),
        },
      });
    }
  }
};
