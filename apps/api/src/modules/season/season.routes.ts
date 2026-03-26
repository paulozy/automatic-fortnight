import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { chooseLeagueSchema } from './season.schemas.js';
import * as seasonService from './season.service.js';

export async function seasonRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/current', async () => {
    return seasonService.getCurrentSeason();
  });

  app.post('/advance-day', async () => {
    return seasonService.advanceDay();
  });

  app.get('/summary', async (request) => {
    const { userId } = request.user as { userId: string };
    return seasonService.getSeasonSummary(userId);
  });

  app.post('/choose-league', async (request) => {
    const { userId } = request.user as { userId: string };
    const input = chooseLeagueSchema.parse(request.body);
    return seasonService.chooseLeague(userId, input);
  });
}
