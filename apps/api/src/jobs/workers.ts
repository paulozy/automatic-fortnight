import { Worker } from 'bullmq';
import { processAdvanceDay } from './advance-day.job.js';
import { processSimulateRound } from './simulate-round.job.js';
import { processUpdatePlayerStates } from './update-player-states.job.js';
import { processSimulateTournament } from './simulate-tournament.job.js';
import { processEndSeason } from './end-season.job.js';

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

export function startWorkers(): void {
  const advanceDayWorker = new Worker('advance-day', processAdvanceDay, {
    connection,
    concurrency: 1,
  });

  const simulateRoundWorker = new Worker('simulate-round', processSimulateRound, {
    connection,
    concurrency: 1,
  });

  const updateStatesWorker = new Worker('update-player-states', processUpdatePlayerStates, {
    connection,
    concurrency: 5,
  });

  const simulateTournamentWorker = new Worker('simulate-tournament', processSimulateTournament, {
    connection,
    concurrency: 1,
  });

  const endSeasonWorker = new Worker('end-season', processEndSeason, {
    connection,
    concurrency: 1,
  });

  for (const worker of [advanceDayWorker, simulateRoundWorker, updateStatesWorker, simulateTournamentWorker, endSeasonWorker]) {
    worker.on('failed', (job, err) => {
      console.error(`Job ${job?.name} failed:`, err.message);
    });
    worker.on('completed', (job) => {
      console.log(`Job ${job.name} completed`);
    });
  }
}
