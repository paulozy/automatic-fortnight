import type { Prisma } from '@prisma/client';
import prisma from '../../shared/prisma.js';
import { NotFoundError, BadRequestError } from '../../shared/errors.js';
import type {
  ListMarketPlayersQuery,
  BuyPlayerInput,
  SellPlayerInput,
  ReleasePlayerInput,
} from './market.schemas.js';

async function findUserTeam(userId: string) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
    include: { players: true },
  });
  if (!team) throw new NotFoundError('You do not have a team');

  return team;
}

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

export async function listMarketPlayers(query: ListMarketPlayersQuery) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const where: Prisma.PlayerWhereInput = {
    OR: [
      { isFreeAgent: true, teamId: null },
      {
        isFreeAgent: false,
        team: {
          isAi: true,
          league: { seasonId: season.id },
        },
      },
    ],
  };

  if (query.position) {
    where.position = query.position;
  }
  if (query.maxPrice !== undefined) {
    where.marketValue = { lte: query.maxPrice };
  }

  const [players, total] = await Promise.all([
    prisma.player.findMany({
      where,
      include: {
        team: { select: { id: true, name: true, isAi: true } },
      },
      orderBy: { marketValue: 'asc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.player.count({ where }),
  ]);

  let result = players.map((p) => ({
    ...p,
    overall: overall(p),
    transferFee: p.isFreeAgent ? 0 : p.marketValue,
  }));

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

export async function buyPlayer(userId: string, input: BuyPlayerInput) {
  const userTeam = await findUserTeam(userId);

  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
    include: { team: true },
  });
  if (!player) throw new NotFoundError('Player not found');

  if (player.teamId === userTeam.id) {
    throw new BadRequestError('Player already belongs to your team');
  }

  if (!player.isFreeAgent && (!player.team || !player.team.isAi)) {
    throw new BadRequestError('Player is not available for transfer');
  }

  const isFreeAgent = player.isFreeAgent && player.teamId === null;
  const fee = isFreeAgent ? 0 : player.marketValue;
  const type = isFreeAgent ? 'free_agent' : 'direct';

  if (userTeam.budget < fee) {
    throw new BadRequestError(
      `Insufficient budget. Need ${fee}, have ${userTeam.budget}`,
    );
  }

  const transfer = await prisma.$transaction(async (tx) => {
    await tx.team.update({
      where: { id: userTeam.id },
      data: { budget: { decrement: fee } },
    });

    if (!isFreeAgent && player.teamId) {
      await tx.team.update({
        where: { id: player.teamId },
        data: { budget: { increment: fee } },
      });
    }

    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: userTeam.id,
        isFreeAgent: false,
        isStarter: false,
      },
    });

    const transfer = await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: player.teamId,
        toTeamId: userTeam.id,
        fee,
        type,
      },
    });

    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 2),
        monthsTogether: 0,
      },
    });

    return transfer;
  });

  return {
    transfer,
    player: await prisma.player.findUnique({
      where: { id: player.id },
      include: { team: { select: { id: true, name: true } } },
    }),
    remainingBudget: userTeam.budget - fee,
  };
}

export async function sellPlayer(userId: string, input: SellPlayerInput) {
  const userTeam = await findUserTeam(userId);

  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
  });
  if (!player) throw new NotFoundError('Player not found');

  if (player.teamId !== userTeam.id) {
    throw new BadRequestError('Player does not belong to your team');
  }

  const teamPlayerCount = userTeam.players.length;
  if (teamPlayerCount <= 5) {
    throw new BadRequestError(
      'Cannot sell: you need at least 5 players in your roster',
    );
  }

  if (player.isStarter) {
    const startersInPosition = userTeam.players.filter(
      (p) => p.position === player.position && p.isStarter && p.id !== player.id,
    );
    if (startersInPosition.length === 0) {
      const subInPosition = userTeam.players.find(
        (p) => p.position === player.position && !p.isStarter,
      );
      if (!subInPosition) {
        throw new BadRequestError(
          `Cannot sell: no replacement for position ${player.position}`,
        );
      }
    }
  }

  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new NotFoundError('No active season');

  const maxAcceptablePrice = Math.round(player.marketValue * 1.5);
  const finalPrice = Math.min(input.askingPrice, maxAcceptablePrice);

  const buyerTeam = await prisma.team.findFirst({
    where: {
      isAi: true,
      league: { seasonId: season.id },
      budget: { gte: finalPrice },
      tournamentEntries: { none: {} },
    },
    orderBy: { budget: 'desc' },
  });

  if (!buyerTeam) {
    throw new BadRequestError(
      'No AI team can afford this player right now. Try a lower price or release instead.',
    );
  }

  const transfer = await prisma.$transaction(async (tx) => {
    await tx.team.update({
      where: { id: userTeam.id },
      data: { budget: { increment: finalPrice } },
    });

    await tx.team.update({
      where: { id: buyerTeam.id },
      data: { budget: { decrement: finalPrice } },
    });

    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: buyerTeam.id,
        isStarter: false,
      },
    });

    const transfer = await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: userTeam.id,
        toTeamId: buyerTeam.id,
        fee: finalPrice,
        type: 'direct',
      },
    });

    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 1),
      },
    });

    if (player.isStarter) {
      const sub = await tx.player.findFirst({
        where: {
          teamId: userTeam.id,
          position: player.position,
          isStarter: false,
        },
      });
      if (sub) {
        await tx.player.update({
          where: { id: sub.id },
          data: { isStarter: true },
        });
      }
    }

    return transfer;
  });

  return {
    transfer,
    soldTo: buyerTeam.name,
    finalPrice,
    newBudget: userTeam.budget + finalPrice,
  };
}

export async function releasePlayer(userId: string, input: ReleasePlayerInput) {
  const userTeam = await findUserTeam(userId);

  const player = await prisma.player.findUnique({
    where: { id: input.playerId },
  });
  if (!player) throw new NotFoundError('Player not found');

  if (player.teamId !== userTeam.id) {
    throw new BadRequestError('Player does not belong to your team');
  }

  const teamPlayerCount = userTeam.players.length;
  if (teamPlayerCount <= 5) {
    throw new BadRequestError(
      'Cannot release: you need at least 5 players in your roster',
    );
  }

  if (player.isStarter) {
    const subInPosition = userTeam.players.find(
      (p) => p.position === player.position && !p.isStarter && p.id !== player.id,
    );
    if (!subInPosition) {
      throw new BadRequestError(
        `Cannot release: no replacement for position ${player.position}`,
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.player.update({
      where: { id: player.id },
      data: {
        teamId: null,
        isFreeAgent: true,
        isStarter: false,
      },
    });

    await tx.transfer.create({
      data: {
        playerId: player.id,
        fromTeamId: userTeam.id,
        toTeamId: userTeam.id,
        fee: 0,
        type: 'free_agent',
      },
    });

    await tx.team.update({
      where: { id: userTeam.id },
      data: {
        synergy: Math.max(0, userTeam.synergy - 1),
      },
    });

    if (player.isStarter) {
      const sub = await tx.player.findFirst({
        where: {
          teamId: userTeam.id,
          position: player.position,
          isStarter: false,
        },
      });
      if (sub) {
        await tx.player.update({
          where: { id: sub.id },
          data: { isStarter: true },
        });
      }
    }
  });

  return { released: true, playerNickname: player.nickname };
}

export async function getTransferHistory(userId: string) {
  const userTeam = await findUserTeam(userId);

  const transfers = await prisma.transfer.findMany({
    where: {
      OR: [
        { fromTeamId: userTeam.id },
        { toTeamId: userTeam.id },
      ],
    },
    include: {
      player: { select: { id: true, nickname: true, position: true } },
      fromTeam: { select: { id: true, name: true } },
      toTeam: { select: { id: true, name: true } },
    },
    orderBy: { completedAt: 'desc' },
  });

  return transfers.map((t) => ({
    ...t,
    direction: t.toTeamId === userTeam.id ? 'in' : 'out',
  }));
}
