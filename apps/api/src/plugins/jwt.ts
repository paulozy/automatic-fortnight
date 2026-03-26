import fp from 'fastify-plugin';
import fjwt from '@fastify/jwt';

export const jwtPlugin = fp(async (app) => {
  app.register(fjwt, {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-prod',
    sign: { expiresIn: '15m' },
  });
});
