import Fastify from 'fastify';
import cors from '@fastify/cors';
import { jwtPlugin } from './plugins/jwt.js';
import { errorHandler } from './shared/errors.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { teamRoutes } from './modules/team/team.routes.js';
import { playerRoutes } from './modules/player/player.routes.js';
import { leagueRoutes } from './modules/league/league.routes.js';
import { seasonRoutes } from './modules/season/season.routes.js';
import { tournamentRoutes } from './modules/tournament/tournament.routes.js';
import { marketRoutes } from './modules/market/market.routes.js';

export function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  // Plugins
  app.register(cors, { origin: true });
  app.register(jwtPlugin);

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    // Zod v4 errors carry an `issues` array
    if ((error as any).issues) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: (error as any).issues,
      });
    }
    return errorHandler(error, request, reply);
  });

  // Routes
  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(teamRoutes, { prefix: '/api/teams' });
  app.register(playerRoutes, { prefix: '/api/players' });
  app.register(leagueRoutes, { prefix: '/api/leagues' });
  app.register(seasonRoutes, { prefix: '/api/season' });
  app.register(tournamentRoutes, { prefix: '/api/tournaments' });
  app.register(marketRoutes, { prefix: '/api/market' });

  return app;
}
