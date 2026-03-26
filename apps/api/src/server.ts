import { buildApp } from './app.js';
import { advanceDayQueue, simulateRoundQueue, simulateTournamentQueue, updatePlayerStatesQueue, endSeasonQueue } from './jobs/queues.js';
import { startWorkers } from './jobs/workers.js';

const app = buildApp();

const start = async () => {
  startWorkers();
  const port = Number(process.env.PORT) || 3000;
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`Server is running on port ${port}`);
};

const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
for (const signal of signals) {
  process.on(signal, async () => {
    await app.close();
    await advanceDayQueue.close();
    await simulateRoundQueue.close();
    await updatePlayerStatesQueue.close();
    await simulateTournamentQueue.close();
    await endSeasonQueue.close();
    process.exit(0);
  });
}

start();
