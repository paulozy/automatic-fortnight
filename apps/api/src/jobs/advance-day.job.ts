import type { Job, Processor } from 'bullmq';
import prisma from '../shared/prisma.js';
import { simulateRoundQueue, simulateTournamentQueue, endSeasonQueue } from './queues.js';
import { generateCalendar } from './generate-calendar.js';
import { generateInternationalTeam, clearNicknameCache } from './generate-international-teams.js';

export interface AdvanceDayResult {
  newDay: number;
  events: string[];
}

async function resetFatigueForAllPlayers(seasonId: string): Promise<void> {
  const players = await prisma.player.findMany({
    where: {
      team: { league: { seasonId } },
    },
  });

  for (const player of players) {
    const newFatigue = Math.max(0, player.fatigue - 2);
    if (newFatigue !== player.fatigue) {
      await prisma.player.update({
        where: { id: player.id },
        data: { fatigue: newFatigue },
      });
    }
  }
}

const PLAYOFF_TRANSITIONS = [
  { splitNumber: 1, playoffsStartDay: 46 },
  { splitNumber: 2, playoffsStartDay: 111 },
  { splitNumber: 3, playoffsStartDay: 201 },
];

interface TournamentConfigEntry {
  name: string;
  type: string;
  splitNumber: number;
  startDay: number;
  endDay: number;
  slots: Record<string, number>;
  format: 'groups_then_knockout' | 'single_elimination';
  groupCount?: number;
  advancePerGroup?: number;
}

const TOURNAMENT_CONFIG: TournamentConfigEntry[] = [
  // Split 1
  {
    name: 'First Stand',
    type: 'international',
    splitNumber: 1,
    startDay: 56,
    endDay: 65,
    slots: { lck: 2, lpl: 2, lec: 1, lcs: 1, cblol: 1 },
    format: 'groups_then_knockout',
    groupCount: 2,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 1',
    type: 'regional_cup',
    splitNumber: 1,
    startDay: 56,
    endDay: 65,
    slots: {},
    format: 'single_elimination',
  },
  // Split 2
  {
    name: 'MSI',
    type: 'international',
    splitNumber: 2,
    startDay: 121,
    endDay: 135,
    slots: { lck: 2, lpl: 2, lec: 1, lcs: 1, cblol: 1 },
    format: 'groups_then_knockout',
    groupCount: 2,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 2',
    type: 'regional_cup',
    splitNumber: 2,
    startDay: 121,
    endDay: 135,
    slots: {},
    format: 'single_elimination',
  },
  // Split 3
  {
    name: 'Worlds',
    type: 'international',
    splitNumber: 3,
    startDay: 216,
    endDay: 240,
    slots: { lck: 3, lpl: 3, lec: 2, lcs: 2, cblol: 2 },
    format: 'groups_then_knockout',
    groupCount: 4,
    advancePerGroup: 2,
  },
  {
    name: 'Regional Cup Split 3',
    type: 'regional_cup',
    splitNumber: 3,
    startDay: 216,
    endDay: 240,
    slots: {},
    format: 'single_elimination',
  },
];

async function getTopTeamsFromSplit(
  leagueId: string,
  splitNumber: number,
  count: number,
): Promise<{ teamId: string; wins: number }[]> {
  const split = await prisma.split.findFirst({
    where: { leagueId, number: splitNumber },
  });
  if (!split) throw new Error(`Split ${splitNumber} not found`);

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: { teams: { where: { isAi: true } } },
  });

  // Include user team too
  const userTeam = await prisma.team.findFirst({
    where: { leagueId, isAi: false },
  });

  const allLeagueTeams = [
    ...(league?.teams ?? []),
    ...(userTeam ? [userTeam] : []),
  ];

  const matches = await prisma.match.findMany({
    where: { splitId: split.id, status: 'finished' },
  });

  const statsMap = new Map<string, { teamId: string; wins: number; losses: number }>();
  for (const team of allLeagueTeams) {
    statsMap.set(team.id, { teamId: team.id, wins: 0, losses: 0 });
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

  return [...statsMap.values()]
    .sort((a, b) => b.wins - a.wins)
    .slice(0, count);
}

async function createTournament(
  config: TournamentConfigEntry,
  seasonId: string,
): Promise<void> {
  const tournament = await prisma.tournament.create({
    data: {
      seasonId,
      name: config.name,
      type: config.type,
      status: 'scheduled',
      splitNumber: config.splitNumber,
      startDay: config.startDay,
      endDay: config.endDay,
    },
  });

  const league = await prisma.league.findFirst({
    where: { seasonId },
  });
  if (!league) throw new Error('No league found');

  if (config.type === 'international') {
    // Register top CBLOL teams
    const cblolSlots = config.slots.cblol ?? 1;
    const topCblolTeams = await getTopTeamsFromSplit(league.id, config.splitNumber, cblolSlots);

    for (let i = 0; i < topCblolTeams.length; i++) {
      await prisma.tournamentParticipant.create({
        data: {
          tournamentId: tournament.id,
          teamId: topCblolTeams[i].teamId,
          regionSlug: 'cblol',
          seed: i + 1,
        },
      });
    }

    // Generate international AI teams
    for (const [regionSlug, slotCount] of Object.entries(config.slots)) {
      if (regionSlug === 'cblol') continue;
      for (let seed = 1; seed <= slotCount; seed++) {
        await generateInternationalTeam({
          seasonId,
          leagueId: league.id,
          regionSlug,
          seed,
          tournamentId: tournament.id,
        });
      }
    }

    clearNicknameCache(tournament.id);
  } else {
    // Regional Cup — all CBLOL teams not in the international tournament
    const internationalTournament = await prisma.tournament.findFirst({
      where: {
        seasonId,
        type: 'international',
        splitNumber: config.splitNumber,
      },
      include: { participants: true },
    });

    const classifiedTeamIds = new Set(
      internationalTournament?.participants
        .filter((p) => p.regionSlug === 'cblol')
        .map((p) => p.teamId) ?? [],
    );

    // Get teams that actually played in this split (excludes international AI teams)
    const split = await prisma.split.findFirst({
      where: { leagueId: league.id, number: config.splitNumber },
    });
    const splitMatches = split
      ? await prisma.match.findMany({
          where: { splitId: split.id },
          select: { teamHomeId: true, teamAwayId: true },
        })
      : [];
    const splitTeamIds = new Set(
      splitMatches.flatMap((m) => [m.teamHomeId, m.teamAwayId]),
    );

    const allSplitTeams = await prisma.team.findMany({
      where: { leagueId: league.id, id: { in: [...splitTeamIds] } },
    });

    const regionalTeams = allSplitTeams.filter((t) => !classifiedTeamIds.has(t.id));

    for (let i = 0; i < regionalTeams.length; i++) {
      await prisma.tournamentParticipant.create({
        data: {
          tournamentId: tournament.id,
          teamId: regionalTeams[i].id,
          regionSlug: 'cblol',
          seed: i + 1,
        },
      });
    }
  }

  await prisma.tournament.update({
    where: { id: tournament.id },
    data: {
      status: config.format === 'single_elimination' ? 'playoffs' : 'groups',
    },
  });
}

export const processAdvanceDay: Processor<Record<string, never>, AdvanceDayResult> = async (
  _job: Job,
) => {
  const events: string[] = [];

  // 1. Find active season
  const season = await prisma.season.findFirst({ where: { status: 'active' } });
  if (!season) throw new Error('No active season');

  // 2. Increment currentDay
  const newDay = season.currentDay + 1;
  await prisma.season.update({
    where: { id: season.id },
    data: { currentDay: newDay },
  });

  // 3. Check split start
  const startingSplit = await prisma.split.findFirst({
    where: {
      league: { seasonId: season.id },
      startDay: newDay,
      status: 'scheduled',
    },
  });
  if (startingSplit) {
    await prisma.split.update({
      where: { id: startingSplit.id },
      data: { status: 'regular' },
    });
    await generateCalendar(startingSplit.id);
    events.push(`Split ${startingSplit.number} started — calendar generated`);
  }

  // 4. Check matches scheduled for this day
  const matches = await prisma.match.findMany({
    where: {
      scheduledDay: newDay,
      status: 'scheduled',
      split: { league: { seasonId: season.id } },
    },
  });
  if (matches.length > 0) {
    await simulateRoundQueue.add('simulate-round', {
      matchIds: matches.map((m) => m.id),
      day: newDay,
    });
    events.push(`${matches.length} matches queued for simulation`);
  }

  // 5. Check playoff transitions
  for (const pt of PLAYOFF_TRANSITIONS) {
    if (newDay === pt.playoffsStartDay) {
      const split = await prisma.split.findFirst({
        where: {
          league: { seasonId: season.id },
          number: pt.splitNumber,
          status: 'regular',
        },
      });
      if (split) {
        await prisma.split.update({
          where: { id: split.id },
          data: { status: 'playoffs' },
        });
        events.push(`Split ${pt.splitNumber} transitioned to playoffs`);
      }
    }
  }

  // 6. Check split end
  const endingSplit = await prisma.split.findFirst({
    where: {
      league: { seasonId: season.id },
      endDay: newDay - 1,
      status: { in: ['regular', 'playoffs'] },
    },
  });
  if (endingSplit) {
    await prisma.split.update({
      where: { id: endingSplit.id },
      data: { status: 'finished' },
    });
    events.push(`Split ${endingSplit.number} finished`);
  }

  // 7. Check tournament start
  for (const config of TOURNAMENT_CONFIG) {
    if (newDay === config.startDay) {
      const existing = await prisma.tournament.findFirst({
        where: { seasonId: season.id, name: config.name },
      });
      if (!existing) {
        await createTournament(config, season.id);
        events.push(`Tournament "${config.name}" created`);
      }
    }
  }

  // 8. Check active tournaments to simulate
  const activeTournaments = await prisma.tournament.findMany({
    where: {
      seasonId: season.id,
      startDay: { lte: newDay },
      endDay: { gte: newDay },
      status: { not: 'finished' },
    },
  });
  for (const tournament of activeTournaments) {
    await simulateTournamentQueue.add('simulate-tournament', {
      tournamentId: tournament.id,
      day: newDay,
    });
    events.push(`Tournament "${tournament.name}" simulation queued`);
  }

  // 9. Rest day fatigue reset
  if (matches.length === 0) {
    await resetFatigueForAllPlayers(season.id);
    events.push('Fatigue reset applied (rest day)');
  }

  // 10. Check season end (day 241)
  if (newDay >= 241) {
    await endSeasonQueue.add('end-season', { seasonId: season.id });
    events.push('End-season job queued');
  }

  return { newDay, events };
};
