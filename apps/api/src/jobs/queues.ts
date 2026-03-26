import { Queue } from 'bullmq';

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

export const advanceDayQueue = new Queue('advance-day', { connection });
export const simulateRoundQueue = new Queue('simulate-round', { connection });
export const updatePlayerStatesQueue = new Queue('update-player-states', { connection });
export const simulateTournamentQueue = new Queue('simulate-tournament', { connection });
export const endSeasonQueue = new Queue('end-season', { connection });
