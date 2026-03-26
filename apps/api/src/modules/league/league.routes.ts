import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { leagueIdParamSchema, splitParamSchema } from './league.schemas.js';
import * as leagueService from './league.service.js';

export async function leagueRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/active', async () => {
    return leagueService.getActiveLeague();
  });

  app.get('/:id', async (request) => {
    const { id } = leagueIdParamSchema.parse(request.params);
    return leagueService.getLeagueById(id);
  });

  app.get('/:id/standings/:splitNumber', async (request) => {
    const { id, splitNumber } = splitParamSchema.parse(request.params);
    return leagueService.getStandings(id, splitNumber);
  });

  app.get('/:id/schedule/:splitNumber', async (request) => {
    const { id, splitNumber } = splitParamSchema.parse(request.params);
    return leagueService.getSchedule(id, splitNumber);
  });
}
