import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { tournamentIdParam } from './tournament.schemas.js';
import * as tournamentService from './tournament.service.js';

export async function tournamentRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/', async () => {
    return tournamentService.listTournaments();
  });

  app.get('/:id', async (request) => {
    const { id } = tournamentIdParam.parse(request.params);
    return tournamentService.getTournamentById(id);
  });

  app.get('/:id/bracket', async (request) => {
    const { id } = tournamentIdParam.parse(request.params);
    return tournamentService.getTournamentBracket(id);
  });

  app.get('/:id/matches', async (request) => {
    const { id } = tournamentIdParam.parse(request.params);
    return tournamentService.getTournamentMatches(id);
  });
}
