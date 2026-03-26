import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../shared/auth.middleware.js';
import { registerSchema, loginSchema, refreshSchema } from './auth.schemas.js';
import * as authService from './auth.service.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const result = await authService.register(app, body);
    return reply.status(201).send(result);
  });

  app.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const result = await authService.login(app, body);
    return reply.send(result);
  });

  app.post('/refresh', async (request, reply) => {
    const body = refreshSchema.parse(request.body);
    const result = await authService.refresh(app, body.refreshToken);
    return reply.send(result);
  });

  app.post(
    '/logout',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { userId } = request.user as { userId: string };
      const { refreshToken } = request.body as { refreshToken?: string };
      const result = await authService.logout(app, userId, refreshToken || '');
      return reply.send(result);
    },
  );
}
