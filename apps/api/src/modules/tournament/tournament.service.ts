import prisma from '../../shared/prisma.js';
import { NotFoundError } from '../../shared/errors.js';

export async function listTournaments() {
  const season = await prisma.season.findFirst({
    where: { status: 'active' },
  });

  if (!season) return { tournaments: [] };

  const tournaments = await prisma.tournament.findMany({
    where: { seasonId: season.id },
    include: { _count: { select: { participants: true } } },
    orderBy: { startDay: 'asc' },
  });

  return {
    tournaments: tournaments.map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      status: t.status,
      splitNumber: t.splitNumber,
      startDay: t.startDay,
      endDay: t.endDay,
      participantCount: t._count.participants,
    })),
  };
}

export async function getTournamentById(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      participants: {
        include: {
          team: { select: { id: true, name: true, gameStyle: true } },
        },
        orderBy: { seed: 'asc' },
      },
    },
  });

  if (!tournament) throw new NotFoundError('Tournament not found');

  return {
    id: tournament.id,
    name: tournament.name,
    type: tournament.type,
    status: tournament.status,
    splitNumber: tournament.splitNumber,
    startDay: tournament.startDay,
    endDay: tournament.endDay,
    participants: tournament.participants.map((p) => ({
      id: p.id,
      team: p.team,
      regionSlug: p.regionSlug,
      seed: p.seed,
      finalPosition: p.finalPosition,
    })),
  };
}

export async function getTournamentBracket(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
  });
  if (!tournament) throw new NotFoundError('Tournament not found');

  const matches = await prisma.tournamentMatch.findMany({
    where: { tournamentId },
    include: {
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
    },
    orderBy: { scheduledDay: 'asc' },
  });

  // Look up regionSlug for each team from participants
  const participants = await prisma.tournamentParticipant.findMany({
    where: { tournamentId },
  });
  const regionMap = new Map(participants.map((p) => [p.teamId, p.regionSlug]));

  const stages: Record<string, { id: string; teamA: { id: string; name: string; regionSlug?: string }; teamB: { id: string; name: string; regionSlug?: string }; scoreA: number | null; scoreB: number | null; stage: string; status: string }[]> = {};

  for (const m of matches) {
    if (!stages[m.stage]) stages[m.stage] = [];
    stages[m.stage].push({
      id: m.id,
      teamA: { id: m.teamA.id, name: m.teamA.name, regionSlug: regionMap.get(m.teamA.id) },
      teamB: { id: m.teamB.id, name: m.teamB.name, regionSlug: regionMap.get(m.teamB.id) },
      scoreA: m.scoreA,
      scoreB: m.scoreB,
      stage: m.stage,
      status: m.status,
    });
  }

  return {
    tournamentId: tournament.id,
    tournamentName: tournament.name,
    stages,
  };
}

export async function getTournamentMatches(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
  });
  if (!tournament) throw new NotFoundError('Tournament not found');

  const matches = await prisma.tournamentMatch.findMany({
    where: { tournamentId },
    include: {
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
      highlights: { select: { phase: true, text: true } },
    },
    orderBy: [{ scheduledDay: 'asc' }, { stage: 'asc' }],
  });

  return {
    matches: matches.map((m) => ({
      id: m.id,
      teamA: m.teamA,
      teamB: m.teamB,
      scoreA: m.scoreA,
      scoreB: m.scoreB,
      stage: m.stage,
      scheduledDay: m.scheduledDay,
      status: m.status,
      highlights: m.highlights,
    })),
  };
}
