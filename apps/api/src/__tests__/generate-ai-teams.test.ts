import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '../shared/prisma.js';
import { generateAiTeamsForLeague } from '../jobs/generate-ai-teams.js';

const TEST_YEAR = 8000 + Math.floor(Math.random() * 1000);

describe('generateAiTeamsForLeague', () => {
  let leagueId: string;

  beforeAll(async () => {
    const region = await prisma.region.upsert({
      where: { slug: 'cblol' },
      update: {},
      create: { name: 'CBLOL', slug: 'cblol', tier: 'minor' },
    });

    const season = await prisma.season.create({
      data: { year: TEST_YEAR, status: 'active', currentDay: 1 },
    });

    const league = await prisma.league.create({
      data: { seasonId: season.id, regionId: region.id, status: 'active' },
    });
    leagueId = league.id;

    await generateAiTeamsForLeague(leagueId);
  });

  it('generates exactly 9 AI teams', async () => {
    const teams = await prisma.team.findMany({
      where: { leagueId, isAi: true },
    });
    expect(teams).toHaveLength(9);
  });

  it('each team has exactly 5 players', async () => {
    const teams = await prisma.team.findMany({
      where: { leagueId, isAi: true },
      include: { players: true },
    });
    for (const team of teams) {
      expect(team.players).toHaveLength(5);
    }
  });

  it('each team has one player per position', async () => {
    const teams = await prisma.team.findMany({
      where: { leagueId, isAi: true },
      include: { players: true },
    });
    const positions = ['top', 'jungle', 'mid', 'adc', 'support'];
    for (const team of teams) {
      const teamPositions = team.players.map((p) => p.position).sort();
      expect(teamPositions).toEqual(positions.sort());
    }
  });

  it('all teams are marked as isAi: true', async () => {
    const teams = await prisma.team.findMany({
      where: { leagueId, isAi: true },
    });
    for (const team of teams) {
      expect(team.isAi).toBe(true);
    }
  });

  it('players have correct initial state', async () => {
    const players = await prisma.player.findMany({
      where: { team: { leagueId, isAi: true } },
    });
    for (const player of players) {
      expect(player.form).toBe(5);
      expect(player.morale).toBe(7);
      expect(player.fatigue).toBe(0);
      expect(player.isFreeAgent).toBe(false);
      expect(player.isStarter).toBe(true);
    }
  });

  it('player technical attributes are within valid ranges', async () => {
    const players = await prisma.player.findMany({
      where: { team: { leagueId, isAi: true } },
    });
    for (const player of players) {
      expect(player.earlyGame).toBeGreaterThanOrEqual(55);
      expect(player.earlyGame).toBeLessThanOrEqual(85);
      expect(player.midGame).toBeGreaterThanOrEqual(55);
      expect(player.midGame).toBeLessThanOrEqual(85);
    }
  });
});
