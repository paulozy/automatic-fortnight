import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import {
  listMarketPlayersQuerySchema,
  buyPlayerSchema,
  sellPlayerSchema,
  releasePlayerSchema,
} from './market.schemas.js';
import * as marketService from './market.service.js';

export async function marketRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/players', async (request) => {
    const query = listMarketPlayersQuerySchema.parse(request.query);
    return marketService.listMarketPlayers(query);
  });

  app.post('/buy', async (request, reply) => {
    const { userId } = request.user as { userId: string };
    const body = buyPlayerSchema.parse(request.body);
    const result = await marketService.buyPlayer(userId, body);
    return reply.status(201).send(result);
  });

  app.post('/sell', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = sellPlayerSchema.parse(request.body);
    return marketService.sellPlayer(userId, body);
  });

  app.post('/release', async (request) => {
    const { userId } = request.user as { userId: string };
    const body = releasePlayerSchema.parse(request.body);
    return marketService.releasePlayer(userId, body);
  });

  app.get('/history', async (request) => {
    const { userId } = request.user as { userId: string };
    return marketService.getTransferHistory(userId);
  });
}
