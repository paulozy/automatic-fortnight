import type { Job, Processor } from 'bullmq';
import prisma from '../shared/prisma.js';
import { calculatePrestigeXp, calculatePrestigeLevel } from './helpers/prestige.js';

export interface EndSeasonData {
  seasonId: string;
}

interface EndSeasonResult {
  seasonId: string;
  year: number;
  events: string[];
}

async function calculateTeamPlacement(
  teamId: string,
  splitId: string,
): Promise<number> {
  const matches = await prisma.match.findMany({
    where: { splitId, status: 'finished' },
  });

  const splitTeamIds = new Set(
    matches.flatMap((m) => [m.teamHomeId, m.teamAwayId]),
  );

  const statsMap = new Map<string, { teamId: string; wins: number; losses: number }>();
  for (const id of splitTeamIds) {
    statsMap.set(id, { teamId: id, wins: 0, losses: 0 });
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

  const sorted = [...statsMap.values()].sort((a, b) => b.wins - a.wins);
  const position = sorted.findIndex((s) => s.teamId === teamId);
  return position >= 0 ? position + 1 : sorted.length;
}

export const processEndSeason: Processor<EndSeasonData, EndSeasonResult> = async (
  job: Job<EndSeasonData>,
) => {
  const { seasonId } = job.data;
  const events: string[] = [];

  const season = await prisma.season.findUnique({
    where: { id: seasonId },
    include: {
      leagues: {
        include: {
          splits: true,
          teams: { include: { players: true } },
        },
      },
    },
  });

  if (!season) throw new Error('Season not found');

  // 1. Marcar leagues como finished
  for (const league of season.leagues) {
    await prisma.league.update({
      where: { id: league.id },
      data: { status: 'finished' },
    });
  }
  events.push('All leagues marked as finished');

  // 2. Marcar splits pendentes como finished
  for (const league of season.leagues) {
    for (const split of league.splits) {
      if (split.status !== 'finished') {
        await prisma.split.update({
          where: { id: split.id },
          data: { status: 'finished' },
        });
      }
    }
  }
  events.push('All splits marked as finished');

  // 3. Calcular standings finais e prestige XP para cada user team
  for (const league of season.leagues) {
    const userTeams = league.teams.filter((t) => !t.isAi && t.userId);

    for (const userTeam of userTeams) {
      if (!userTeam.userId) continue;

      // 3a. Calcular posicao final no ultimo split
      const lastSplit = league.splits
        .filter((s) => s.status === 'finished')
        .sort((a, b) => b.number - a.number)[0];

      let leaguePlacement = 10;
      if (lastSplit) {
        leaguePlacement = await calculateTeamPlacement(userTeam.id, lastSplit.id);
      }

      // 3b. Calcular prestige XP ganho
      const prestigeXp = await calculatePrestigeXp(
        userTeam.id,
        leaguePlacement,
        seasonId,
      );

      // 3c. Atualizar User com prestige
      const user = await prisma.user.findUnique({ where: { id: userTeam.userId } });
      if (user) {
        const newXp = user.prestigeXp + prestigeXp;
        const newLevel = calculatePrestigeLevel(newXp);
        await prisma.user.update({
          where: { id: userTeam.userId },
          data: {
            prestigeXp: newXp,
            prestigeLevel: newLevel,
          },
        });
        events.push(
          `User ${user.username}: +${prestigeXp} prestige XP (placement: ${leaguePlacement}), level ${newLevel}`,
        );
      }
    }
  }

  // 4. Garantir season status = finished
  await prisma.season.update({
    where: { id: seasonId },
    data: { status: 'finished' },
  });
  events.push('Season officially closed');

  return { seasonId, year: season.year, events };
};
