import type { Job, Processor } from 'bullmq';
import type { TournamentInput } from '@oesm/simulation-engine';
import { simulateTournament } from '@oesm/simulation-engine';
import prisma from '../shared/prisma.js';
import { buildTeamSnapshot } from './helpers/build-snapshots.js';

export interface SimulateTournamentData {
  tournamentId: string;
  day: number;
}

export const processSimulateTournament: Processor<SimulateTournamentData> = async (
  job: Job<SimulateTournamentData>,
) => {
  const { tournamentId } = job.data;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      participants: {
        include: {
          team: { include: { players: { where: { isStarter: true } } } },
        },
      },
      matches: true,
    },
  });

  if (!tournament || tournament.status === 'finished') return;

  // If tournament already has matches, it was already simulated
  if (tournament.matches.length > 0) return;

  await runFullTournament(tournament);
};

type TournamentWithParticipants = NonNullable<
  Awaited<ReturnType<typeof prisma.tournament.findUnique<{
    include: {
      participants: {
        include: {
          team: { include: { players: { where: { isStarter: true } } } };
        };
      };
      matches: true;
    };
  }>>>
>;

async function runFullTournament(tournament: TournamentWithParticipants): Promise<void> {
  const teamSnapshots = tournament.participants.map((p) =>
    buildTeamSnapshot(p.team),
  );

  const format = tournament.participants.length <= 4
    ? 'single_elimination' as const
    : 'groups_then_knockout' as const;

  const groupCount = tournament.name === 'Worlds' ? 4 : 2;
  const advancePerGroup = 2;

  const input: TournamentInput = {
    teams: teamSnapshots,
    format,
    groupCount,
    advancePerGroup,
  };

  const result = simulateTournament(input);

  // Distribute matches across tournament days
  const totalDays = tournament.endDay - tournament.startDay + 1;
  const matchesPerDay = Math.max(1, Math.ceil(result.matches.length / totalDays));
  let currentDay = tournament.startDay;
  let matchesOnDay = 0;

  for (const matchResult of result.matches) {
    const tournamentMatch = await prisma.tournamentMatch.create({
      data: {
        tournamentId: tournament.id,
        teamAId: matchResult.teamAId,
        teamBId: matchResult.teamBId,
        stage: matchResult.stage,
        scoreA: matchResult.scoreA,
        scoreB: matchResult.scoreB,
        scheduledDay: currentDay,
        status: 'finished',
      },
    });

    if (matchResult.highlights.length > 0) {
      await prisma.tournamentMatchHighlight.createMany({
        data: matchResult.highlights.map((h) => ({
          matchId: tournamentMatch.id,
          phase: h.phase,
          text: h.text,
        })),
      });
    }

    matchesOnDay++;
    if (matchesOnDay >= matchesPerDay) {
      matchesOnDay = 0;
      currentDay = Math.min(currentDay + 1, tournament.endDay);
    }
  }

  // Persist final positions
  for (const standing of result.finalStandings) {
    await prisma.tournamentParticipant.updateMany({
      where: {
        tournamentId: tournament.id,
        teamId: standing.teamId,
      },
      data: { finalPosition: standing.position },
    });
  }

  // Mark tournament as finished
  await prisma.tournament.update({
    where: { id: tournament.id },
    data: { status: 'finished' },
  });
}
