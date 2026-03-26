import type { Job, Processor } from 'bullmq';
import { simulateSeries } from '@oesm/simulation-engine';
import prisma from '../shared/prisma.js';
import { updatePlayerStatesQueue } from './queues.js';
import { buildTeamSnapshot } from './helpers/build-snapshots.js';

export interface SimulateRoundData {
  matchIds: string[];
  day: number;
}

export const processSimulateRound: Processor<SimulateRoundData> = async (
  job: Job<SimulateRoundData>,
) => {
  const { matchIds } = job.data;

  for (const matchId of matchIds) {
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        split: true,
        teamHome: { include: { players: { where: { isStarter: true } } } },
        teamAway: { include: { players: { where: { isStarter: true } } } },
      },
    });

    if (!match || match.status !== 'scheduled') continue;

    const homeSnapshot = buildTeamSnapshot(match.teamHome);
    const awaySnapshot = buildTeamSnapshot(match.teamAway);

    // MD3 for regular, MD5 for playoffs
    const isPlayoffs = match.split.status === 'playoffs';
    const bestOf: 3 | 5 = isPlayoffs ? 5 : 3;

    const result = simulateSeries(homeSnapshot, awaySnapshot, bestOf);

    // Persist match result
    await prisma.match.update({
      where: { id: matchId },
      data: {
        scoreHome: result.scoreHome,
        scoreAway: result.scoreAway,
        status: 'finished',
      },
    });

    // Persist highlights
    if (result.highlights.length > 0) {
      await prisma.matchHighlight.createMany({
        data: result.highlights.map((h) => ({
          matchId,
          phase: h.phase,
          text: h.text,
          mvpPlayerId: h.mvpPlayerId ?? null,
        })),
      });
    }

    // Queue player state updates
    await updatePlayerStatesQueue.add('update-player-states', {
      matchId,
      winnerId: result.winnerId,
      loserId: result.loserId,
      homeTeamId: match.teamHomeId,
      awayTeamId: match.teamAwayId,
    });
  }
};
