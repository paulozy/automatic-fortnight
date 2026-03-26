import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { FastifyInstance } from 'fastify';
import prisma from '../../shared/prisma.js';
import redis from '../../shared/redis.js';
import { ConflictError, UnauthorizedError } from '../../shared/errors.js';
import type { RegisterInput, LoginInput } from './auth.schemas.js';

const REFRESH_TTL = 30 * 24 * 60 * 60; // 30 days in seconds
const SALT_ROUNDS = 10;

function refreshKey(userId: string, tokenId: string) {
  return `refresh:${userId}:${tokenId}`;
}

export async function register(app: FastifyInstance, input: RegisterInput) {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.email }, { username: input.username }],
    },
  });

  if (existing) {
    const field = existing.email === input.email ? 'email' : 'username';
    throw new ConflictError(`User with this ${field} already exists`);
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      username: input.username,
      passwordHash,
    },
  });

  const tokens = await generateTokens(app, user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    ...tokens,
  };
}

export async function login(app: FastifyInstance, input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const tokens = await generateTokens(app, user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      prestigeLevel: user.prestigeLevel,
      prestigeXp: user.prestigeXp,
    },
    ...tokens,
  };
}

export async function refresh(app: FastifyInstance, refreshToken: string) {
  let payload: { userId: string; tokenId: string; type: string };

  try {
    payload = app.jwt.verify<{ userId: string; tokenId: string; type: string }>(
      refreshToken,
    );
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }

  if (payload.type !== 'refresh') {
    throw new UnauthorizedError('Invalid token type');
  }

  const key = refreshKey(payload.userId, payload.tokenId);
  const exists = await redis.exists(key);

  if (!exists) {
    throw new UnauthorizedError('Refresh token has been revoked');
  }

  // Rotate: remove old token
  await redis.del(key);

  const tokens = await generateTokens(app, payload.userId);

  return tokens;
}

export async function logout(
  app: FastifyInstance,
  userId: string,
  refreshToken: string,
) {
  let payload: { tokenId: string };

  try {
    payload = app.jwt.verify<{ tokenId: string }>(refreshToken);
  } catch {
    // Token invalid/expired — still consider logout successful
  }

  if (payload!) {
    const key = refreshKey(userId, payload.tokenId);
    await redis.del(key);
  }

  return { success: true };
}

async function generateTokens(app: FastifyInstance, userId: string) {
  const accessToken = app.jwt.sign({ userId });

  const tokenId = randomUUID();
  const refreshToken = app.jwt.sign(
    { userId, tokenId, type: 'refresh' },
    { expiresIn: '30d' },
  );

  const key = refreshKey(userId, tokenId);
  await redis.set(key, '1', 'EX', REFRESH_TTL);

  return { accessToken, refreshToken };
}
