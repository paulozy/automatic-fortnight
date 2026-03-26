import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '../shared/prisma.js';
import { processEndSeason } from '../jobs/end-season.job.js';
import type { Job } from 'bullmq';

function mockJob<T>(data: T): Job<T> {
  return { data } as unknown as Job<T>;
}

// Use unique year based on timestamp to avoid conflicts with parallel tests
const TEST_YEAR = 9000 + Math.floor(Math.random() * 1000);

describe('end-season job', () => {
  let seasonId: string;
  let userId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: `endseason-${Date.now()}@test.dev`,
        username: `endseason_${Date.now()}`,
        passwordHash: 'hash',
        prestigeXp: 0,
        prestigeLevel: 1,
      },
    });
    userId = user.id;

    const region = await prisma.region.upsert({
      where: { slug: 'cblol' },
      update: {},
      create: { name: 'CBLOL', slug: 'cblol', tier: 'minor' },
    });

    const season = await prisma.season.create({
      data: { year: TEST_YEAR, status: 'active', currentDay: 241 },
    });
    seasonId = season.id;

    const league = await prisma.league.create({
      data: { seasonId: season.id, regionId: region.id, status: 'active' },
    });

    const split = await prisma.split.create({
      data: {
        leagueId: league.id,
        number: 3,
        status: 'finished',
        startDay: 141,
        endDay: 215,
      },
    });

    const userTeam = await prisma.team.create({
      data: {
        leagueId: league.id,
        userId,
        name: 'TestTeam',
        isAi: false,
        budget: 500000,
      },
    });

    const aiTeam = await prisma.team.create({
      data: {
        leagueId: league.id,
        name: 'AITeam',
        isAi: true,
        budget: 500000,
      },
    });

    for (let i = 0; i < 5; i++) {
      await prisma.match.create({
        data: {
          splitId: split.id,
          teamHomeId: userTeam.id,
          teamAwayId: aiTeam.id,
          scheduledDay: 150 + i,
          status: 'finished',
          scoreHome: 2,
          scoreAway: 0,
        },
      });
    }

    await processEndSeason(mockJob({ seasonId }));
  });

  it('marks season as finished', async () => {
    const season = await prisma.season.findUnique({ where: { id: seasonId } });
    expect(season!.status).toBe('finished');
  });

  it('marks leagues as finished', async () => {
    const leagues = await prisma.league.findMany({ where: { seasonId } });
    for (const league of leagues) {
      expect(league.status).toBe('finished');
    }
  });

  it('marks all splits as finished', async () => {
    const leagues = await prisma.league.findMany({ where: { seasonId } });
    for (const league of leagues) {
      const splits = await prisma.split.findMany({ where: { leagueId: league.id } });
      for (const split of splits) {
        expect(split.status).toBe('finished');
      }
    }
  });

  it('awards prestige XP to the user (placement 1 = 500 base + 100 completion)', async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user!.prestigeXp).toBeGreaterThanOrEqual(600);
  });

  it('updates prestige level based on XP', async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user!.prestigeLevel).toBeGreaterThanOrEqual(2);
  });
});
