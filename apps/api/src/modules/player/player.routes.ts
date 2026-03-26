import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { playerIdParamSchema, listPlayersQuerySchema } from './player.schemas.js';
import * as playerService from './player.service.js';

export async function playerRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/', async (request) => {
    const query = listPlayersQuerySchema.parse(request.query);
    return playerService.list(query);
  });

  app.get('/:id', async (request) => {
    const { id } = playerIdParamSchema.parse(request.params);
    return playerService.getById(id);
  });
}
