import type { Prisma } from '@prisma/client';
import prisma from '../../shared/prisma.js';
import { NotFoundError } from '../../shared/errors.js';
import type { ListPlayersQuery } from './player.schemas.js';

function overall(p: {
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
}) {
  return Math.round(
    (p.earlyGame + p.midGame + p.lateGame + p.consistency + p.adaptation) / 5,
  );
}

export async function getById(playerId: string) {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    include: { team: { select: { id: true, name: true } } },
  });

  if (!player) throw new NotFoundError('Player not found');

  return { ...player, overall: overall(player) };
}

export async function list(query: ListPlayersQuery) {
  const where: Prisma.PlayerWhereInput = {};

  if (query.position) where.position = query.position;
  if (query.freeAgent !== undefined) where.isFreeAgent = query.freeAgent;

  const [players, total] = await Promise.all([
    prisma.player.findMany({
      where,
      include: { team: { select: { id: true, name: true } } },
      orderBy: { earlyGame: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.player.count({ where }),
  ]);

  let result = players.map((p) => ({ ...p, overall: overall(p) }));

  if (query.minOverall) {
    result = result.filter((p) => p.overall >= query.minOverall!);
  }
  if (query.maxOverall) {
    result = result.filter((p) => p.overall <= query.maxOverall!);
  }

  return {
    data: result,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
