import prisma from '../../shared/prisma.js';
import { NotFoundError, BadRequestError } from '../../shared/errors.js';
import { advanceDayQueue } from '../../jobs/queues.js';
import type { AdvanceDayResult } from '../../jobs/advance-day.job.js';
import { QueueEvents } from 'bullmq';
import type { ChooseLeagueInput } from './season.schemas.js';
import { calculatePrestigeXp } from '../../jobs/helpers/prestige.js';
import { generateAiTeamsForLeague, generateUserTeamPlayers } from '../../jobs/generate-ai-teams.js';

function getCurrentPhase(day: number): string {
  if (day <= 5) return 'setup';
  if (day <= 45) return 'split_1_regular';
  if (day <= 55) return 'split_1_playoffs';
  if (day <= 65) return 'first_stand';
  if (day <= 70) return 'break_1';
  if (day <= 110) return 'split_2_regular';
  if (day <= 120) return 'split_2_playoffs';
  if (day <= 135) return 'msi';
  if (day <= 140) return 'break_2';
  if (day <= 200) return 'split_3_regular';
  if (day <= 215) return 'split_3_playoffs';
  if (day <= 240) return 'worlds';
  return 'season_end';
}

const SEASON_EVENTS = [
  { day: 6, description: 'Split 1 starts' },
  { day: 46, description: 'Split 1 playoffs' },
  { day: 56, description: 'First Stand tournament' },
  { day: 66, description: 'Break 1' },
  { day: 71, description: 'Split 2 starts' },
  { day: 111, description: 'Split 2 playoffs' },
  { day: 121, description: 'MSI' },
  { day: 136, description: 'Break 2' },
  { day: 141, description: 'Split 3 starts' },
  { day: 201, description: 'Split 3 playoffs' },
  { day: 216, description: 'Worlds' },
  { day: 241, description: 'Season ends' },
];

export async function getCurrentSeason() {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
    include: {
      leagues: {
        include: {
          splits: { orderBy: { number: 'asc' } },
        },
      },
    },
  });
  if (!season) {
    const lastSeason = await prisma.season.findFirst({
      where: { status: 'finished' },
      orderBy: { year: 'desc' },
    });
    return {
      id: null,
      year: lastSeason?.year ?? 0,
      currentDay: 0,
      status: 'between_seasons' as const,
      splits: [],
      currentPhase: 'choose_league',
      nextEvent: null,
      matchesToday: 0,
    };
  }

  const splits = season.leagues.flatMap((l) =>
    l.splits.map((s) => ({
      number: s.number,
      status: s.status,
      startDay: s.startDay,
      endDay: s.endDay,
    })),
  );

  const matchesToday = await prisma.match.count({
    where: {
      scheduledDay: season.currentDay,
      split: { league: { seasonId: season.id } },
    },
  });

  const nextEvent =
    SEASON_EVENTS.find((e) => e.day > season.currentDay) ?? null;

  return {
    id: season.id,
    year: season.year,
    currentDay: season.currentDay,
    status: season.status,
    splits,
    currentPhase: getCurrentPhase(season.currentDay),
    nextEvent,
    matchesToday,
  };
}

export async function advanceDay(): Promise<AdvanceDayResult> {
  const job = await advanceDayQueue.add('advance-day', {});

  const queueEvents = new QueueEvents('advance-day', {
    connection: {
      host: process.env.REDIS_HOST || 'localhost',
      port: Number(process.env.REDIS_PORT) || 6379,
    },
  });

  try {
    const result = await job.waitUntilFinished(queueEvents, 30_000);
    return result as AdvanceDayResult;
  } finally {
    await queueEvents.close();
  }
}

interface SeasonSummary {
  seasonId: string;
  year: number;
  team: {
    id: string;
    name: string;
    leaguePlacement: number;
  };
  splits: {
    number: number;
    placement: number;
    wins: number;
    losses: number;
  }[];
  tournaments: {
    name: string;
    type: string;
    finalPosition: number | null;
    participated: boolean;
  }[];
  prestigeXpEarned: number;
  prestigeLevel: number;
  prestigeXp: number;
  canChooseLeague: boolean;
}

export async function getSeasonSummary(userId: string): Promise<SeasonSummary> {
  const season = await prisma.season.findFirst({
    where: { status: 'finished' },
    orderBy: { year: 'desc' },
  });
  if (!season) throw new NotFoundError('No finished season found');

  const userTeam = await prisma.team.findFirst({
    where: {
      userId,
      league: { seasonId: season.id },
    },
  });
  if (!userTeam) throw new NotFoundError('User had no team in the last season');

  const league = await prisma.league.findFirst({
    where: { seasonId: season.id },
    include: { splits: { orderBy: { number: 'asc' } } },
  });
  if (!league) throw new NotFoundError('No league found for season');

  // Calcula placement e W/L por split
  const splitResults = [];
  for (const split of league.splits) {
    const matches = await prisma.match.findMany({
      where: { splitId: split.id, status: 'finished' },
    });

    const splitTeamIds = new Set(matches.flatMap((m) => [m.teamHomeId, m.teamAwayId]));
    const statsMap = new Map<string, { wins: number; losses: number }>();
    for (const id of splitTeamIds) {
      statsMap.set(id, { wins: 0, losses: 0 });
    }
    for (const match of matches) {
      const h = statsMap.get(match.teamHomeId);
      const a = statsMap.get(match.teamAwayId);
      if (!h || !a) continue;
      if ((match.scoreHome ?? 0) > (match.scoreAway ?? 0)) { h.wins++; a.losses++; }
      else { a.wins++; h.losses++; }
    }

    const sorted = [...statsMap.entries()]
      .sort(([, a], [, b]) => b.wins - a.wins);
    const pos = sorted.findIndex(([id]) => id === userTeam.id);
    const userStats = statsMap.get(userTeam.id) ?? { wins: 0, losses: 0 };

    splitResults.push({
      number: split.number,
      placement: pos >= 0 ? pos + 1 : sorted.length,
      wins: userStats.wins,
      losses: userStats.losses,
    });
  }

  // Busca resultados em torneios
  const tournaments = await prisma.tournament.findMany({
    where: { seasonId: season.id },
    include: {
      participants: {
        where: { teamId: userTeam.id },
      },
    },
    orderBy: { startDay: 'asc' },
  });

  const tournamentResults = tournaments.map((t) => ({
    name: t.name,
    type: t.type,
    finalPosition: t.participants[0]?.finalPosition ?? null,
    participated: t.participants.length > 0,
  }));

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User not found');

  const activeSeason = await prisma.season.findFirst({ where: { status: 'active' } });

  const lastPlacement = splitResults[splitResults.length - 1]?.placement ?? 10;
  const prestigeXpEarned = await calculatePrestigeXp(userTeam.id, lastPlacement, season.id);

  return {
    seasonId: season.id,
    year: season.year,
    team: {
      id: userTeam.id,
      name: userTeam.name,
      leaguePlacement: lastPlacement,
    },
    splits: splitResults,
    tournaments: tournamentResults,
    prestigeXpEarned,
    prestigeLevel: user.prestigeLevel,
    prestigeXp: user.prestigeXp,
    canChooseLeague: !activeSeason,
  };
}

interface NewSeasonResult {
  seasonId: string;
  year: number;
  leagueId: string;
  teamId: string;
  teamName: string;
}

export async function chooseLeague(
  userId: string,
  input: ChooseLeagueInput,
): Promise<NewSeasonResult> {
  const activeSeason = await prisma.season.findFirst({ where: { status: 'active' } });
  if (activeSeason) {
    throw new BadRequestError('There is already an active season');
  }

  const region = await prisma.region.findUnique({
    where: { slug: input.regionSlug },
  });
  if (!region) throw new NotFoundError(`Region "${input.regionSlug}" not found`);

  const lastSeason = await prisma.season.findFirst({
    orderBy: { year: 'desc' },
  });
  const newYear = (lastSeason?.year ?? 0) + 1;

  const season = await prisma.season.create({
    data: {
      year: newYear,
      status: 'active',
      currentDay: 1,
    },
  });

  const league = await prisma.league.create({
    data: {
      seasonId: season.id,
      regionId: region.id,
      status: 'active',
    },
  });

  const splitDefs = [
    { number: 1, startDay: 6, endDay: 55 },
    { number: 2, startDay: 71, endDay: 120 },
    { number: 3, startDay: 141, endDay: 215 },
  ];
  for (const s of splitDefs) {
    await prisma.split.create({
      data: {
        leagueId: league.id,
        number: s.number,
        status: 'scheduled',
        startDay: s.startDay,
        endDay: s.endDay,
      },
    });
  }

  const userTeam = await prisma.team.create({
    data: {
      leagueId: league.id,
      userId,
      name: input.teamName,
      isAi: false,
      budget: 500000,
      coins: 1000,
      gameStyle: 'balanced',
      synergy: 3,
      monthsTogether: 0,
    },
  });

  await generateUserTeamPlayers(userTeam.id);
  await generateAiTeamsForLeague(league.id);

  return {
    seasonId: season.id,
    year: newYear,
    leagueId: league.id,
    teamId: userTeam.id,
    teamName: input.teamName,
  };
}
