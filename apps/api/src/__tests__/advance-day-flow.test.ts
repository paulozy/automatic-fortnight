import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '../shared/prisma.js';
import { processAdvanceDay } from '../jobs/advance-day.job.js';
import { processSimulateRound } from '../jobs/simulate-round.job.js';
import { processUpdatePlayerStates } from '../jobs/update-player-states.job.js';
import type { Job } from 'bullmq';

// Helper: create a mock job that returns data
function mockJob<T>(data: T): Job<T> {
  return { data } as unknown as Job<T>;
}

describe('advance-day flow', () => {
  let seasonId: string;
  let leagueId: string;
  let splitId: string;

  beforeAll(async () => {
    // Verify seed data exists: active season with currentDay at a known state
    const season = await prisma.season.findFirst({ where: { status: 'active' } });
    expect(season).toBeTruthy();
    seasonId = season!.id;

    const league = await prisma.league.findFirst({
      where: { seasonId },
      include: { teams: { include: { players: true } } },
    });
    expect(league).toBeTruthy();
    leagueId = league!.id;

    // Ensure at least 2 teams with starters
    const teamsWithStarters = league!.teams.filter(
      (t) => t.players.filter((p) => p.isStarter).length >= 5,
    );
    expect(teamsWithStarters.length).toBeGreaterThanOrEqual(2);

    const split = await prisma.split.findFirst({
      where: { leagueId, number: 1 },
    });
    expect(split).toBeTruthy();
    splitId = split!.id;
  });

  it('advance-day increments currentDay', async () => {
    const seasonBefore = await prisma.season.findUnique({ where: { id: seasonId } });
    const dayBefore = seasonBefore!.currentDay;

    const result = await processAdvanceDay(mockJob({}));

    expect(result.newDay).toBe(dayBefore + 1);

    const seasonAfter = await prisma.season.findUnique({ where: { id: seasonId } });
    expect(seasonAfter!.currentDay).toBe(dayBefore + 1);
  });

  it('advance to split startDay starts split and generates calendar', async () => {
    // Reset to day before split 1 starts
    const split = await prisma.split.findUnique({ where: { id: splitId } });
    const startDay = split!.startDay;

    await prisma.season.update({
      where: { id: seasonId },
      data: { currentDay: startDay - 1 },
    });
    await prisma.split.update({
      where: { id: splitId },
      data: { status: 'scheduled' },
    });
    // Clean up any existing matches for this split
    await prisma.matchHighlight.deleteMany({
      where: { match: { splitId } },
    });
    await prisma.match.deleteMany({ where: { splitId } });

    const result = await processAdvanceDay(mockJob({}));

    expect(result.newDay).toBe(startDay);
    expect(result.events).toContain(`Split 1 started — calendar generated`);

    // Split should be 'regular' now
    const updatedSplit = await prisma.split.findUnique({ where: { id: splitId } });
    expect(updatedSplit!.status).toBe('regular');

    // Matches should have been created
    const matches = await prisma.match.findMany({ where: { splitId } });
    expect(matches.length).toBe(45); // 10 teams → 45 round-robin matches
  });

  it('advance to match day queues simulation', async () => {
    // Find first match day
    const firstMatch = await prisma.match.findFirst({
      where: { splitId, status: 'scheduled' },
      orderBy: { scheduledDay: 'asc' },
    });
    expect(firstMatch).toBeTruthy();

    // Set season to day before the first match
    await prisma.season.update({
      where: { id: seasonId },
      data: { currentDay: firstMatch!.scheduledDay - 1 },
    });

    const result = await processAdvanceDay(mockJob({}));

    expect(result.newDay).toBe(firstMatch!.scheduledDay);
    expect(result.events.some((e) => e.includes('matches queued for simulation'))).toBe(true);
  });

  it('simulate-round processes matches and persists results', async () => {
    // Get scheduled matches for today
    const season = await prisma.season.findUnique({ where: { id: seasonId } });
    const scheduledMatches = await prisma.match.findMany({
      where: {
        splitId,
        scheduledDay: season!.currentDay,
        status: 'scheduled',
      },
    });
    expect(scheduledMatches.length).toBeGreaterThan(0);

    const matchIds = scheduledMatches.map((m) => m.id);

    await processSimulateRound(
      mockJob({ matchIds, day: season!.currentDay }),
    );

    // All matches should now be finished
    for (const matchId of matchIds) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      expect(match!.status).toBe('finished');
      expect(match!.scoreHome).not.toBeNull();
      expect(match!.scoreAway).not.toBeNull();

      // One team should have won the series
      const totalGames = match!.scoreHome! + match!.scoreAway!;
      expect(totalGames).toBeGreaterThanOrEqual(2); // MD3 minimum 2 games
      expect(totalGames).toBeLessThanOrEqual(3);    // MD3 maximum 3 games
    }

    // Highlights should have been created
    const highlights = await prisma.matchHighlight.findMany({
      where: { matchId: { in: matchIds } },
    });
    expect(highlights.length).toBeGreaterThan(0);
  });

  it('update-player-states updates player form/morale/fatigue/xp', async () => {
    // Get a finished match
    const finishedMatch = await prisma.match.findFirst({
      where: { splitId, status: 'finished' },
      include: {
        teamHome: { include: { players: { where: { isStarter: true } } } },
        teamAway: { include: { players: { where: { isStarter: true } } } },
      },
    });
    expect(finishedMatch).toBeTruthy();

    // Record player states before
    const allPlayerIds = [
      ...finishedMatch!.teamHome.players.map((p) => p.id),
      ...finishedMatch!.teamAway.players.map((p) => p.id),
    ];
    const playersBefore = await prisma.player.findMany({
      where: { id: { in: allPlayerIds } },
    });

    const winnerId =
      (finishedMatch!.scoreHome ?? 0) > (finishedMatch!.scoreAway ?? 0)
        ? finishedMatch!.teamHomeId
        : finishedMatch!.teamAwayId;
    const loserId =
      winnerId === finishedMatch!.teamHomeId
        ? finishedMatch!.teamAwayId
        : finishedMatch!.teamHomeId;

    await processUpdatePlayerStates(
      mockJob({
        matchId: finishedMatch!.id,
        winnerId,
        loserId,
        homeTeamId: finishedMatch!.teamHomeId,
        awayTeamId: finishedMatch!.teamAwayId,
      }),
    );

    // Verify at least some players had state changes
    const playersAfter = await prisma.player.findMany({
      where: { id: { in: allPlayerIds } },
    });

    let anyChanged = false;
    for (const after of playersAfter) {
      const before = playersBefore.find((p) => p.id === after.id)!;
      if (
        after.form !== before.form ||
        after.morale !== before.morale ||
        after.fatigue !== before.fatigue ||
        after.xp !== before.xp
      ) {
        anyChanged = true;
      }
      // All values should be within bounds
      expect(after.form).toBeGreaterThanOrEqual(1);
      expect(after.form).toBeLessThanOrEqual(10);
      expect(after.morale).toBeGreaterThanOrEqual(1);
      expect(after.morale).toBeLessThanOrEqual(10);
      expect(after.fatigue).toBeGreaterThanOrEqual(0);
      expect(after.fatigue).toBeLessThanOrEqual(10);
      expect(after.xp).toBeGreaterThanOrEqual(0);
    }

    expect(anyChanged).toBe(true);
  });

  it('rest day applies fatigue reset', async () => {
    // Advance to a day with no matches
    const season = await prisma.season.findUnique({ where: { id: seasonId } });
    const currentDay = season!.currentDay;

    // Find a day without scheduled matches
    const matchDays = await prisma.match.findMany({
      where: { splitId },
      select: { scheduledDay: true },
    });
    const matchDaySet = new Set(matchDays.map((m) => m.scheduledDay));

    let restDay = currentDay + 1;
    while (matchDaySet.has(restDay) && restDay < 45) {
      restDay++;
    }

    // Set a player's fatigue to something > 0 so we can verify reset
    const player = await prisma.player.findFirst({
      where: { team: { leagueId } },
    });
    await prisma.player.update({
      where: { id: player!.id },
      data: { fatigue: 6 },
    });

    await prisma.season.update({
      where: { id: seasonId },
      data: { currentDay: restDay - 1 },
    });

    const result = await processAdvanceDay(mockJob({}));

    expect(result.events).toContain('Fatigue reset applied (rest day)');

    const updatedPlayer = await prisma.player.findUnique({ where: { id: player!.id } });
    expect(updatedPlayer!.fatigue).toBe(4); // 6 - 2 = 4
  });
});
