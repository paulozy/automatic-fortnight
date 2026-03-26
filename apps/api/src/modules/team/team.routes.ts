import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import {
  updateStyleSchema,
  updateLineupSchema,
  teamIdParamSchema,
} from './team.schemas.js';
import * as teamService from './team.service.js';

export async function teamRoutes(app: FastifyInstance) {
  // All team routes require authentication
  app.addHook('preHandler', authenticate);

  app.get('/mine', async (request) => {
    const { userId } = request.user as { userId: string };
    return teamService.getMyTeam(userId);
  });

  app.patch('/mine/style', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = updateStyleSchema.parse(request.body);
    return teamService.updateStyle(userId, body);
  });

  app.patch('/mine/lineup', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = updateLineupSchema.parse(request.body);
    return teamService.updateLineup(userId, body);
  });

  app.get('/:id', async (request) => {
    const { id } = teamIdParamSchema.parse(request.params);
    return teamService.getTeamById(id);
  });

  app.get('/:id/players', async (request) => {
    const { id } = teamIdParamSchema.parse(request.params);
    return teamService.getTeamPlayers(id);
  });
}
