import prisma from '../../shared/prisma.js';

export const LEAGUE_PLACEMENT_XP: Record<number, number> = {
  1: 500,
  2: 350,
  3: 250,
  4: 180,
  5: 130,
  6: 90,
  7: 60,
  8: 40,
  9: 25,
  10: 15,
};

export const TOURNAMENT_POSITION_XP: Record<string, Record<number, number>> = {
  'Worlds': { 1: 1000, 2: 500, 3: 300, 4: 300 },
  'MSI': { 1: 600, 2: 300, 3: 150, 4: 150 },
  'First Stand': { 1: 400, 2: 200, 3: 100, 4: 100 },
  'Regional Cup': { 1: 150, 2: 75, 3: 40, 4: 40 },
};

export const SEASON_COMPLETION_XP = 100;

export const PRESTIGE_THRESHOLDS = [
  { level: 1, xp: 0 },
  { level: 2, xp: 500 },
  { level: 3, xp: 1200 },
  { level: 4, xp: 2100 },
  { level: 5, xp: 3300 },
  { level: 6, xp: 4800 },
  { level: 7, xp: 6600 },
  { level: 8, xp: 8800 },
  { level: 9, xp: 11500 },
  { level: 10, xp: 15000 },
];

export function calculatePrestigeLevel(totalXp: number): number {
  let level = 1;
  for (const threshold of PRESTIGE_THRESHOLDS) {
    if (totalXp >= threshold.xp) {
      level = threshold.level;
    } else {
      break;
    }
  }
  return level;
}

export async function calculatePrestigeXp(
  teamId: string,
  leaguePlacement: number,
  seasonId: string,
): Promise<number> {
  let totalXp = 0;

  // 1. XP por posicao na liga
  totalXp += LEAGUE_PLACEMENT_XP[leaguePlacement] ?? 10;

  // 2. XP por resultados em torneios
  const participations = await prisma.tournamentParticipant.findMany({
    where: {
      teamId,
      tournament: { seasonId },
      finalPosition: { not: null },
    },
    include: { tournament: true },
  });

  for (const p of participations) {
    const tournamentName = p.tournament.name.startsWith('Regional Cup')
      ? 'Regional Cup'
      : p.tournament.name;
    const xpTable = TOURNAMENT_POSITION_XP[tournamentName];
    if (xpTable && p.finalPosition !== null) {
      totalXp += xpTable[p.finalPosition] ?? 0;
    }
  }

  // 3. Bonus por completar a temporada
  totalXp += SEASON_COMPLETION_XP;

  return totalXp;
}
