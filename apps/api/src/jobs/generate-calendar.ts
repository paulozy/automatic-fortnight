import prisma from '../shared/prisma.js';

interface CalendarMatch {
  teamHomeId: string;
  teamAwayId: string;
  scheduledDay: number;
}

export function generateRoundRobin(teamIds: string[]): [string, string][] {
  const fixtures: [string, string][] = [];
  for (let i = 0; i < teamIds.length; i++) {
    for (let j = i + 1; j < teamIds.length; j++) {
      fixtures.push([teamIds[i], teamIds[j]]);
    }
  }
  // Shuffle to avoid predictable patterns
  for (let i = fixtures.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [fixtures[i], fixtures[j]] = [fixtures[j], fixtures[i]];
  }
  return fixtures;
}

export function distributeMatches(
  fixtures: [string, string][],
  startDay: number,
  regularEndDay: number,
  matchesPerDay: number,
): CalendarMatch[] {
  const totalDays = regularEndDay - startDay + 1;
  const totalMatchDays = Math.ceil(fixtures.length / matchesPerDay);

  // Spread match days evenly across the available regular days
  const gap = Math.floor(totalDays / totalMatchDays);
  const matchDays: number[] = [];
  for (let i = 0; i < totalMatchDays; i++) {
    matchDays.push(startDay + i * gap);
  }

  const matches: CalendarMatch[] = [];
  for (let i = 0; i < fixtures.length; i++) {
    const dayIndex = Math.floor(i / matchesPerDay);
    const [teamHomeId, teamAwayId] = fixtures[i];
    matches.push({
      teamHomeId,
      teamAwayId,
      scheduledDay: matchDays[dayIndex],
    });
  }

  return matches;
}

// Regular phase day ranges per split number
const SPLIT_REGULAR_DAYS: Record<number, { startDay: number; regularEndDay: number }> = {
  1: { startDay: 6, regularEndDay: 45 },
  2: { startDay: 71, regularEndDay: 110 },
  3: { startDay: 141, regularEndDay: 200 },
};

export async function generateCalendar(splitId: string): Promise<void> {
  const split = await prisma.split.findUnique({
    where: { id: splitId },
    include: { league: { include: { teams: true } } },
  });

  if (!split) throw new Error('Split not found');

  // Exclude international AI teams (budget = 0, created for tournaments only)
  const leagueTeams = split.league.teams.filter((t) => t.budget > 0 || !t.isAi);
  const teamIds = leagueTeams.map((t) => t.id);
  if (teamIds.length < 2) throw new Error('Need at least 2 teams to generate calendar');

  const fixtures = generateRoundRobin(teamIds);

  // 10 teams → 5 matches per day (half the league plays each day)
  const matchesPerDay = Math.floor(teamIds.length / 2);

  const regularDays = SPLIT_REGULAR_DAYS[split.number];
  const startDay = regularDays?.startDay ?? split.startDay;
  const regularEndDay = regularDays?.regularEndDay ?? split.endDay;

  const calendarMatches = distributeMatches(fixtures, startDay, regularEndDay, matchesPerDay);

  await prisma.match.createMany({
    data: calendarMatches.map((m) => ({
      splitId,
      teamHomeId: m.teamHomeId,
      teamAwayId: m.teamAwayId,
      scheduledDay: m.scheduledDay,
      status: 'scheduled',
    })),
  });
}
