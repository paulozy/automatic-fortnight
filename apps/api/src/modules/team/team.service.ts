import prisma from '../../shared/prisma.js';
import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import type { UpdateStyleInput, UpdateLineupInput } from './team.schemas.js';

const POSITIONS = ['top', 'jungle', 'mid', 'adc', 'support'] as const;

export async function getMyTeam(userId: string) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
    include: {
      players: { orderBy: { position: 'asc' } },
      league: { include: { region: true } },
    },
  });

  if (!team) throw new NotFoundError('You do not have a team');

  return team;
}

export async function updateStyle(userId: string, input: UpdateStyleInput) {
  const team = await findUserTeam(userId);

  return prisma.team.update({
    where: { id: team.id },
    data: { gameStyle: input.gameStyle },
  });
}

export async function updateLineup(userId: string, input: UpdateLineupInput) {
  const team = await findUserTeam(userId);

  const allPlayerIds = [...input.starters, ...input.subs];
  const players = await prisma.player.findMany({
    where: { id: { in: allPlayerIds }, teamId: team.id },
  });

  if (players.length !== allPlayerIds.length) {
    throw new BadRequestError('Some players do not belong to your team');
  }

  // Validate all 5 positions are covered by starters
  const starterPlayers = players.filter((p) => input.starters.includes(p.id));
  const positions = starterPlayers.map((p) => p.position);
  const missingPositions = POSITIONS.filter((pos) => !positions.includes(pos));

  if (missingPositions.length > 0) {
    throw new BadRequestError(
      `Missing positions in starters: ${missingPositions.join(', ')}`,
    );
  }

  // Update all players on the team in a transaction
  await prisma.$transaction([
    // Set all team players as non-starters first
    prisma.player.updateMany({
      where: { teamId: team.id },
      data: { isStarter: false },
    }),
    // Set starters
    prisma.player.updateMany({
      where: { id: { in: input.starters } },
      data: { isStarter: true },
    }),
  ]);

  return prisma.player.findMany({
    where: { teamId: team.id },
    orderBy: { position: 'asc' },
  });
}

export async function getTeamById(teamId: string) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      league: { include: { region: true } },
      players: {
        where: { isStarter: true },
        orderBy: { position: 'asc' },
      },
    },
  });

  if (!team) throw new NotFoundError('Team not found');

  return team;
}

export async function getTeamPlayers(teamId: string) {
  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team) throw new NotFoundError('Team not found');

  return prisma.player.findMany({
    where: { teamId },
    orderBy: [{ isStarter: 'desc' }, { position: 'asc' }],
  });
}

async function findUserTeam(userId: string) {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const team = await prisma.team.findFirst({
    where: { userId, league: { seasonId: season.id } },
  });

  if (!team) throw new NotFoundError('You do not have a team');

  return team;
}
