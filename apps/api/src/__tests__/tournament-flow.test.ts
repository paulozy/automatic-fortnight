import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import prisma from '../shared/prisma.js';
import { processAdvanceDay } from '../jobs/advance-day.job.js';
import { processSimulateRound } from '../jobs/simulate-round.job.js';
import { processSimulateTournament } from '../jobs/simulate-tournament.job.js';
import type { Job } from 'bullmq';

function mockJob<T>(data: T): Job<T> {
  return { data } as unknown as Job<T>;
}

const INTERNATIONAL_TEAM_NAMES = [
  'T1', 'Gen.G', 'Hanwha Life', 'DRX',
  'JDG', 'Bilibili Gaming', 'Top Esports', 'Weibo Gaming',
  'G2 Esports', 'Fnatic', 'MAD Lions',
  'Cloud9', 'Team Liquid', 'FlyQuest',
];

async function cleanupTournamentData(seasonId: string, leagueId: string) {
  const existingTournaments = await prisma.tournament.findMany({
    where: { seasonId },
  });
  for (const t of existingTournaments) {
    await prisma.tournamentMatchHighlight.deleteMany({
      where: { match: { tournamentId: t.id } },
    });
    await prisma.tournamentMatch.deleteMany({ where: { tournamentId: t.id } });
    await prisma.tournamentParticipant.deleteMany({ where: { tournamentId: t.id } });
  }
  await prisma.tournament.deleteMany({ where: { seasonId } });

  const internationalTeams = await prisma.team.findMany({
    where: { leagueId, name: { in: INTERNATIONAL_TEAM_NAMES } },
  });
  for (const team of internationalTeams) {
    await prisma.player.deleteMany({ where: { teamId: team.id } });
    await prisma.team.delete({ where: { id: team.id } });
  }
}

describe('tournament flow', () => {
  let seasonId: string;
  let leagueId: string;
  let splitId: string;

  beforeAll(async () => {
    const season = await prisma.season.findFirst({ where: { status: 'active' } });
    expect(season).toBeTruthy();
    seasonId = season!.id;

    const league = await prisma.league.findFirst({ where: { seasonId } });
    expect(league).toBeTruthy();
    leagueId = league!.id;

    const split = await prisma.split.findFirst({ where: { leagueId, number: 1 } });
    expect(split).toBeTruthy();
    splitId = split!.id;

    // Clean up any existing tournaments and international teams from prior runs first
    await cleanupTournamentData(seasonId, leagueId);

    // Ensure split 1 is active and has finished matches for standings
    const splitState = await prisma.split.findUnique({ where: { id: splitId } });
    if (splitState!.status === 'scheduled') {
      await prisma.split.update({ where: { id: splitId }, data: { status: 'regular' } });
    }

    const matches = await prisma.match.findMany({ where: { splitId } });
    if (matches.length === 0) {
      const { generateCalendar } = await import('../jobs/generate-calendar.js');
      await generateCalendar(splitId);
    }

    // Simulate all scheduled matches so standings exist
    const scheduledMatches = await prisma.match.findMany({
      where: { splitId, status: 'scheduled' },
    });
    for (const m of scheduledMatches) {
      // Simulate one by one to handle potential stale records gracefully
      try {
        await processSimulateRound(mockJob({ matchIds: [m.id], day: 1 }));
      } catch {
        // Match may have been modified by parallel test — skip
      }
    }
  });

  afterAll(async () => {
    // Clean up tournament data after tests so other test files aren't affected
    if (seasonId && leagueId) {
      await cleanupTournamentData(seasonId, leagueId);
    }
  });

  it('advance to day 56 creates First Stand and Regional Cup', async () => {
    // Set season to day 55
    await prisma.season.update({
      where: { id: seasonId },
      data: { currentDay: 55 },
    });

    const result = await processAdvanceDay(mockJob({}));

    expect(result.newDay).toBe(56);
    expect(result.events.some((e) => e.includes('First Stand'))).toBe(true);
    expect(result.events.some((e) => e.includes('Regional Cup Split 1'))).toBe(true);

    // Verify tournaments created
    const tournaments = await prisma.tournament.findMany({
      where: { seasonId, splitNumber: 1 },
      include: { participants: true },
    });
    expect(tournaments.length).toBe(2);

    const firstStand = tournaments.find((t) => t.name === 'First Stand');
    expect(firstStand).toBeTruthy();
    expect(firstStand!.type).toBe('international');
    expect(firstStand!.status).toBe('groups');
    // 1 CBLOL + 2 LCK + 2 LPL + 1 LEC + 1 LCS = 7
    expect(firstStand!.participants.length).toBe(7);

    const regionalCup = tournaments.find((t) => t.name === 'Regional Cup Split 1');
    expect(regionalCup).toBeTruthy();
    expect(regionalCup!.type).toBe('regional_cup');
    expect(regionalCup!.status).toBe('playoffs');
    // 10 total CBLOL teams minus 1 classified = 9
    expect(regionalCup!.participants.length).toBe(9);
  });

  it('does not recreate tournaments on the same day', async () => {
    // Set season back to day 55 and advance again
    await prisma.season.update({
      where: { id: seasonId },
      data: { currentDay: 55 },
    });

    const result = await processAdvanceDay(mockJob({}));

    // Tournaments should NOT be recreated (they already exist)
    expect(result.events.filter((e) => e.includes('Tournament') && e.includes('created')).length).toBe(0);

    const tournaments = await prisma.tournament.findMany({
      where: { seasonId, splitNumber: 1 },
    });
    expect(tournaments.length).toBe(2);
  });

  it('international teams have correct attributes per region', async () => {
    const firstStand = await prisma.tournament.findFirst({
      where: { seasonId, name: 'First Stand' },
      include: {
        participants: {
          include: {
            team: { include: { players: true } },
          },
        },
      },
    });

    // Check LCK teams
    const lckParticipants = firstStand!.participants.filter((p) => p.regionSlug === 'lck');
    expect(lckParticipants.length).toBe(2);

    for (const p of lckParticipants) {
      expect(p.team.isAi).toBe(true);
      expect(p.team.players.length).toBe(5);

      for (const player of p.team.players) {
        // LCK tech range: 72-92
        expect(player.earlyGame).toBeGreaterThanOrEqual(72);
        expect(player.earlyGame).toBeLessThanOrEqual(92);
        // LCK mental range: 70-90
        expect(player.mentality).toBeGreaterThanOrEqual(70);
        expect(player.mentality).toBeLessThanOrEqual(90);
      }
    }

    // Check CBLOL team is a real team (not AI international)
    const cblolParticipants = firstStand!.participants.filter((p) => p.regionSlug === 'cblol');
    expect(cblolParticipants.length).toBe(1);
  });

  it('simulate-tournament processes First Stand completely', async () => {
    const firstStand = await prisma.tournament.findFirst({
      where: { seasonId, name: 'First Stand' },
    });
    expect(firstStand).toBeTruthy();

    await processSimulateTournament(
      mockJob({ tournamentId: firstStand!.id, day: 56 }),
    );

    // Tournament should be finished
    const updated = await prisma.tournament.findUnique({
      where: { id: firstStand!.id },
      include: {
        matches: true,
        participants: true,
      },
    });
    expect(updated!.status).toBe('finished');
    expect(updated!.matches.length).toBeGreaterThan(0);

    // All matches should be finished with scores
    for (const match of updated!.matches) {
      expect(match.status).toBe('finished');
      expect(match.scoreA).not.toBeNull();
      expect(match.scoreB).not.toBeNull();
    }

    // All participants should have finalPosition
    for (const p of updated!.participants) {
      expect(p.finalPosition).not.toBeNull();
    }

    // Position 1 should exist (champion)
    const champion = updated!.participants.find((p) => p.finalPosition === 1);
    expect(champion).toBeTruthy();

    // Highlights should have been created
    const highlights = await prisma.tournamentMatchHighlight.findMany({
      where: { match: { tournamentId: firstStand!.id } },
    });
    expect(highlights.length).toBeGreaterThan(0);
  });

  it('simulate-tournament processes Regional Cup completely', async () => {
    const regionalCup = await prisma.tournament.findFirst({
      where: { seasonId, name: 'Regional Cup Split 1' },
    });
    expect(regionalCup).toBeTruthy();

    await processSimulateTournament(
      mockJob({ tournamentId: regionalCup!.id, day: 56 }),
    );

    const updated = await prisma.tournament.findUnique({
      where: { id: regionalCup!.id },
      include: { matches: true, participants: true },
    });
    expect(updated!.status).toBe('finished');
    expect(updated!.matches.length).toBeGreaterThan(0);

    for (const match of updated!.matches) {
      expect(match.status).toBe('finished');
    }

    const champion = updated!.participants.find((p) => p.finalPosition === 1);
    expect(champion).toBeTruthy();
  });

  it('already finished tournament is not re-processed', async () => {
    const firstStand = await prisma.tournament.findFirst({
      where: { seasonId, name: 'First Stand' },
      include: { matches: true },
    });

    const matchCountBefore = firstStand!.matches.length;

    await processSimulateTournament(
      mockJob({ tournamentId: firstStand!.id, day: 57 }),
    );

    const updated = await prisma.tournament.findUnique({
      where: { id: firstStand!.id },
      include: { matches: true },
    });
    expect(updated!.matches.length).toBe(matchCountBefore);
  });
});
