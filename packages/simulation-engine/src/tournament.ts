import type {
  TeamSnapshot,
  TournamentInput,
  TournamentResult,
  TournamentMatchResult,
  RandomFn,
} from './types.js';
import { simulateSeries } from './match.js';

interface GroupStanding {
  teamId: string;
  wins: number;
  losses: number;
  headToHead: Map<string, number>;
}

function getStage(remainingTeams: number): 'quarterfinals' | 'semifinals' | 'final' {
  if (remainingTeams === 2) return 'final';
  if (remainingTeams === 4) return 'semifinals';
  return 'quarterfinals';
}

export function runGroupStage(
  groups: TeamSnapshot[][],
  random?: RandomFn,
): { standings: GroupStanding[][]; matches: TournamentMatchResult[] } {
  const allMatches: TournamentMatchResult[] = [];
  const allStandings: GroupStanding[][] = [];

  for (const group of groups) {
    const standings = new Map<string, GroupStanding>();
    for (const team of group) {
      standings.set(team.id, {
        teamId: team.id,
        wins: 0,
        losses: 0,
        headToHead: new Map(),
      });
    }

    // Round robin: every team plays every other team
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const series = simulateSeries(group[i], group[j], 5, random);

        allMatches.push({
          teamAId: group[i].id,
          teamBId: group[j].id,
          stage: 'groups',
          scoreA: series.scoreHome,
          scoreB: series.scoreAway,
          highlights: series.highlights,
        });

        const winnerStanding = standings.get(series.winnerId)!;
        const loserStanding = standings.get(series.loserId)!;
        winnerStanding.wins++;
        loserStanding.losses++;
        winnerStanding.headToHead.set(
          series.loserId,
          (winnerStanding.headToHead.get(series.loserId) ?? 0) + 1,
        );
      }
    }

    // Sort by wins (desc), then head-to-head tiebreaker
    const sorted = [...standings.values()].sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      const aBeatsB = a.headToHead.get(b.teamId) ?? 0;
      const bBeatsA = b.headToHead.get(a.teamId) ?? 0;
      return bBeatsA - aBeatsB;
    });

    allStandings.push(sorted);
  }

  return { standings: allStandings, matches: allMatches };
}

export function runKnockoutStage(
  teams: TeamSnapshot[],
  random?: RandomFn,
): { matches: TournamentMatchResult[]; finalStandings: { teamId: string; position: number }[] } {
  const matches: TournamentMatchResult[] = [];
  let currentRound = [...teams];
  const eliminated: { teamId: string; round: number }[] = [];
  let round = 0;

  while (currentRound.length > 1) {
    round++;
    const nextRound: TeamSnapshot[] = [];
    const stage = getStage(currentRound.length);

    for (let i = 0; i < currentRound.length; i += 2) {
      const teamA = currentRound[i];
      const teamB = currentRound[i + 1];
      const series = simulateSeries(teamA, teamB, 5, random);

      matches.push({
        teamAId: teamA.id,
        teamBId: teamB.id,
        stage,
        scoreA: series.scoreHome,
        scoreB: series.scoreAway,
        highlights: series.highlights,
      });

      const winner = series.winnerId === teamA.id ? teamA : teamB;
      const loser = series.winnerId === teamA.id ? teamB : teamA;
      nextRound.push(winner);
      eliminated.push({ teamId: loser.id, round });
    }

    currentRound = nextRound;
  }

  // Build standings: winner first, then eliminated in reverse round order
  const finalStandings: { teamId: string; position: number }[] = [];
  finalStandings.push({ teamId: currentRound[0].id, position: 1 });

  let nextPos = 2;
  for (let r = round; r >= 1; r--) {
    const eliminatedInRound = eliminated.filter((e) => e.round === r);
    for (const e of eliminatedInRound) {
      finalStandings.push({ teamId: e.teamId, position: nextPos++ });
    }
  }

  return { matches, finalStandings };
}

export function simulateTournament(
  input: TournamentInput,
  random?: RandomFn,
): TournamentResult {
  const teamMap = new Map(input.teams.map((t) => [t.id, t]));

  // Single elimination: straight to knockout bracket
  if (input.format === 'single_elimination') {
    const { matches, finalStandings } = runKnockoutStage(input.teams, random);
    return { matches, finalStandings };
  }

  // Groups then knockout
  const groupCount = input.groupCount ?? 2;
  const advancePerGroup = input.advancePerGroup ?? 2;

  // Divide teams into groups (snake draft)
  const groups: TeamSnapshot[][] = Array.from({ length: groupCount }, () => []);
  input.teams.forEach((team, i) => {
    groups[i % groupCount].push(team);
  });

  // Run group stage
  const { standings, matches: groupMatches } = runGroupStage(groups, random);

  // Determine advancing teams with cross-seeding
  let advancingTeams: TeamSnapshot[];

  if (groupCount === 2 && advancePerGroup === 2) {
    // Standard cross: 1A vs 2B, 1B vs 2A
    advancingTeams = [
      teamMap.get(standings[0][0].teamId)!,
      teamMap.get(standings[1][1].teamId)!,
      teamMap.get(standings[1][0].teamId)!,
      teamMap.get(standings[0][1].teamId)!,
    ];
  } else {
    // Generic: interleave ranks across groups
    advancingTeams = [];
    for (let rank = 0; rank < advancePerGroup; rank++) {
      for (let g = 0; g < groupCount; g++) {
        if (rank < standings[g].length) {
          advancingTeams.push(teamMap.get(standings[g][rank].teamId)!);
        }
      }
    }
  }

  // Run knockout stage
  const { matches: knockoutMatches, finalStandings: knockoutStandings } =
    runKnockoutStage(advancingTeams, random);

  // Combine standings: knockout results + eliminated group stage teams
  const allMatches = [...groupMatches, ...knockoutMatches];
  const finalStandings = [...knockoutStandings];

  let nextPos = knockoutStandings.length + 1;
  for (const groupStanding of standings) {
    for (let i = advancePerGroup; i < groupStanding.length; i++) {
      finalStandings.push({
        teamId: groupStanding[i].teamId,
        position: nextPos++,
      });
    }
  }

  return { matches: allMatches, finalStandings };
}
