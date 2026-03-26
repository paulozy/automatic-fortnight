import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';
import prisma from '../shared/prisma.js';

const app = buildApp();

const uid = Date.now().toString(36).slice(-6);
const TEST_USER = {
  email: `chooseleague-${uid}@oesm.dev`,
  username: `choose_${uid}`,
  password: 'password123',
};

let accessToken: string;
let savedActiveSeasonIds: string[] = [];

beforeAll(async () => {
  await app.ready();

  // Ensure cblol region exists
  await prisma.region.upsert({
    where: { slug: 'cblol' },
    update: {},
    create: { name: 'CBLOL', slug: 'cblol', tier: 'minor' },
  });

  // Save and temporarily deactivate active seasons so chooseLeague can work
  const activeSeasons = await prisma.season.findMany({ where: { status: 'active' } });
  savedActiveSeasonIds = activeSeasons.map((s) => s.id);
  if (savedActiveSeasonIds.length > 0) {
    await prisma.season.updateMany({
      where: { id: { in: savedActiveSeasonIds } },
      data: { status: 'finished' },
    });
  }

  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'content-type': 'application/json' },
    payload: TEST_USER,
  });
  const body = res.json();
  accessToken = body.accessToken;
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

describe('POST /api/season/choose-league', () => {
  it('requires auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/season/choose-league',
      headers: { 'content-type': 'application/json' },
      payload: { regionSlug: 'cblol', teamName: 'MyTeam' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 404 for invalid region', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/season/choose-league',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      payload: { regionSlug: 'nonexistent', teamName: 'MyTeam' },
    });
    expect(res.statusCode).toBe(404);
  });

  it('creates new season with league, team, and splits', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/season/choose-league',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      payload: { regionSlug: 'cblol', teamName: 'TestSquad' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.seasonId).toBeDefined();
    expect(body.year).toBeGreaterThanOrEqual(1);
    expect(body.leagueId).toBeDefined();
    expect(body.teamId).toBeDefined();
    expect(body.teamName).toBe('TestSquad');

    // Verify splits
    const splits = await prisma.split.findMany({
      where: { leagueId: body.leagueId },
      orderBy: { number: 'asc' },
    });
    expect(splits).toHaveLength(3);
    expect(splits[0].startDay).toBe(6);
    expect(splits[0].endDay).toBe(55);
    expect(splits[1].startDay).toBe(71);
    expect(splits[2].startDay).toBe(141);

    // Verify user team has 5 players
    const userPlayers = await prisma.player.findMany({
      where: { teamId: body.teamId },
    });
    expect(userPlayers).toHaveLength(5);

    // Verify 9 AI teams created
    const aiTeams = await prisma.team.findMany({
      where: { leagueId: body.leagueId, isAi: true },
    });
    expect(aiTeams).toHaveLength(9);

    // Total = 10 teams (1 user + 9 AI)
    const allTeams = await prisma.team.findMany({
      where: { leagueId: body.leagueId },
    });
    expect(allTeams).toHaveLength(10);

    // Clean up: mark the new season as finished so it doesn't interfere
    await prisma.season.update({
      where: { id: body.seasonId },
      data: { status: 'finished' },
    });
  });

  it('returns 400 if active season already exists', async () => {
    // Create a temporary active season
    const tempSeason = await prisma.season.create({
      data: { year: 7000 + Math.floor(Math.random() * 1000), status: 'active', currentDay: 1 },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/season/choose-league',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      payload: { regionSlug: 'cblol', teamName: 'AnotherTeam' },
    });
    expect(res.statusCode).toBe(400);

    // Clean up
    await prisma.season.update({
      where: { id: tempSeason.id },
      data: { status: 'finished' },
    });
  });
});

describe('GET /api/season/current — between seasons', () => {
  it('returns between_seasons when no active season', async () => {
    // Temporarily mark all active seasons as finished
    const active = await prisma.season.findMany({ where: { status: 'active' } });
    const activeIds = active.map((s) => s.id);
    if (activeIds.length > 0) {
      await prisma.season.updateMany({
        where: { id: { in: activeIds } },
        data: { status: 'finished' },
      });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/season/current',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('between_seasons');
    expect(body.id).toBeNull();
    expect(body.currentPhase).toBe('choose_league');

    // Restore
    if (activeIds.length > 0) {
      await prisma.season.updateMany({
        where: { id: { in: activeIds } },
        data: { status: 'active' },
      });
    }
  });
});
