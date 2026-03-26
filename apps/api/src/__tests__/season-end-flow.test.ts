import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';
import prisma from '../shared/prisma.js';
import { processEndSeason } from '../jobs/end-season.job.js';
import type { Job } from 'bullmq';

function mockJob<T>(data: T): Job<T> {
  return { data } as unknown as Job<T>;
}

const app = buildApp();

const uid = Date.now().toString(36).slice(-6);
const TEST_USER = {
  email: `flow-${uid}@oesm.dev`,
  username: `flow_${uid}`,
  password: 'password123',
};

let accessToken: string;
let userId: string;
let seasonId: string;
let seasonYear: number;
let savedActiveSeasonIds: string[] = [];

beforeAll(async () => {
  await app.ready();

  // Register user
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'content-type': 'application/json' },
    payload: TEST_USER,
  });
  const body = res.json();
  accessToken = body.accessToken;
  userId = body.user.id;

  // Save and deactivate active seasons temporarily
  const activeSeasons = await prisma.season.findMany({ where: { status: 'active' } });
  savedActiveSeasonIds = activeSeasons.map((s) => s.id);
  if (savedActiveSeasonIds.length > 0) {
    await prisma.season.updateMany({
      where: { id: { in: savedActiveSeasonIds } },
      data: { status: 'finished' },
    });
  }

  // Get highest year to create our season above it
  const lastSeason = await prisma.season.findFirst({ orderBy: { year: 'desc' } });
  seasonYear = (lastSeason?.year ?? 0) + 100;

  const region = await prisma.region.upsert({
    where: { slug: 'cblol' },
    update: {},
    create: { name: 'CBLOL', slug: 'cblol', tier: 'minor' },
  });

  const season = await prisma.season.create({
    data: { year: seasonYear, status: 'active', currentDay: 241 },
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
      name: 'FlowTeam',
      isAi: false,
      budget: 500000,
    },
  });

  const aiTeam = await prisma.team.create({
    data: {
      leagueId: league.id,
      name: 'FlowAI',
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
        scoreAway: 1,
      },
    });
  }

  // Run end-season
  await processEndSeason(mockJob({ seasonId }));
});

afterAll(async () => {
  // Restore previously active seasons
  if (savedActiveSeasonIds.length > 0) {
    await prisma.season.updateMany({
      where: { id: { in: savedActiveSeasonIds } },
      data: { status: 'active' },
    });
  }
  await app.close();
});

describe('Season end flow', () => {
  it('GET /api/season/summary returns season summary', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/season/summary',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.seasonId).toBe(seasonId);
    expect(body.year).toBe(seasonYear);
    expect(body.team.name).toBe('FlowTeam');
    expect(body.team.leaguePlacement).toBe(1);
    expect(body.splits).toHaveLength(1);
    expect(body.splits[0].wins).toBe(5);
    expect(body.prestigeXpEarned).toBeGreaterThan(0);
    expect(body.prestigeLevel).toBeGreaterThanOrEqual(1);
    expect(body.canChooseLeague).toBe(true);
  });

  it('GET /api/season/summary requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/season/summary',
    });
    expect(res.statusCode).toBe(401);
  });

  it('GET /api/season/current returns between_seasons', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/season/current',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('between_seasons');
  });

  it('POST /api/season/choose-league creates new season after end', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/season/choose-league',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      payload: { regionSlug: 'cblol', teamName: 'NewFlowTeam' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.year).toBe(seasonYear + 1);
    expect(body.teamName).toBe('NewFlowTeam');

    // Verify GET /api/season/current now returns active season
    const currentRes = await app.inject({
      method: 'GET',
      url: '/api/season/current',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    const current = currentRes.json();
    expect(current.status).toBe('active');
    expect(current.currentDay).toBe(1);

    // Clean up: mark new season as finished so it doesn't interfere
    await prisma.season.update({
      where: { id: body.seasonId },
      data: { status: 'finished' },
    });
  });
});
