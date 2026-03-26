import prisma from '../../shared/prisma.js';
import { NotFoundError } from '../../shared/errors.js';

export async function getActiveLeague() {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });
  if (!season) throw new NotFoundError('No active season');

  const league = await prisma.league.findFirst({
    where: { seasonId: season.id },
    include: {
      region: true,
      splits: { orderBy: { number: 'asc' } },
    },
  });

  if (!league) throw new NotFoundError('No league found for the active season');

  return league;
}

export async function getLeagueById(leagueId: string) {
  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: {
      region: true,
      splits: { orderBy: { number: 'asc' } },
      teams: {
        orderBy: { name: 'asc' },
        include: {
          players: {
            where: { isStarter: true },
            orderBy: { position: 'asc' },
          },
        },
      },
    },
  });

  if (!league) throw new NotFoundError('League not found');

  return league;
}

export async function getStandings(leagueId: string, splitNumber: number) {
  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: { teams: true },
  });
  if (!league) throw new NotFoundError('League not found');

  const split = await prisma.split.findFirst({
    where: { leagueId, number: splitNumber },
  });
  if (!split) throw new NotFoundError('Split not found');

  const matches = await prisma.match.findMany({
    where: { splitId: split.id, status: 'finished' },
  });

  // Build standings
  const statsMap = new Map<string, { wins: number; losses: number }>();
  for (const team of league.teams) {
    statsMap.set(team.id, { wins: 0, losses: 0 });
  }

  for (const match of matches) {
    const homeStats = statsMap.get(match.teamHomeId);
    const awayStats = statsMap.get(match.teamAwayId);
    if (!homeStats || !awayStats) continue;

    if ((match.scoreHome ?? 0) > (match.scoreAway ?? 0)) {
      homeStats.wins++;
      awayStats.losses++;
    } else {
      awayStats.wins++;
      homeStats.losses++;
    }
  }

  const standings = league.teams
    .map((team) => {
      const stats = statsMap.get(team.id)!;
      return {
        teamId: team.id,
        teamName: team.name,
        wins: stats.wins,
        losses: stats.losses,
        winRate:
          stats.wins + stats.losses > 0
            ? stats.wins / (stats.wins + stats.losses)
            : 0,
      };
    })
    .sort((a, b) => b.winRate - a.winRate || b.wins - a.wins);

  return {
    split: { id: split.id, number: split.number, status: split.status },
    standings,
  };
}

export async function getSchedule(leagueId: string, splitNumber: number) {
  const split = await prisma.split.findFirst({
    where: { leagueId, number: splitNumber },
  });
  if (!split) throw new NotFoundError('Split not found');

  const matches = await prisma.match.findMany({
    where: { splitId: split.id },
    include: {
      teamHome: { select: { id: true, name: true } },
      teamAway: { select: { id: true, name: true } },
    },
    orderBy: { scheduledDay: 'asc' },
  });

  return {
    split: { id: split.id, number: split.number, status: split.status },
    matches,
  };
}
