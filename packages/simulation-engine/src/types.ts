import type { Position, GameStyle, HighlightPhase } from '@oesm/shared-types';

export type RandomFn = () => number;

export interface PlayerSnapshot {
  id: string;
  nickname: string;
  position: Position;
  // Technical (1-100)
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
  // Mental (1-100)
  mentality: number;
  leadership: number;
  coachability: number;
  lanExperience: number;
  // Floating state
  form: number;       // 1-10
  morale: number;     // 1-10
  fatigue: number;    // 0-10
  xp: number;
}

export interface TeamSnapshot {
  id: string;
  name: string;
  gameStyle: GameStyle;
  synergy: number;        // 0-15
  monthsTogether: number;
  players: PlayerSnapshot[];  // exactly 5 (starters)
}

export interface Highlight {
  phase: HighlightPhase;
  text: string;
  mvpPlayerId?: string;
}

export interface PlayerPerformance {
  playerId: string;
  effectiveScore: number;
  phase: 'early' | 'mid' | 'late';
}

export interface MatchResult {
  winnerId: string;
  loserId: string;
  scoreHome: number;   // 1 or 0
  scoreAway: number;   // 1 or 0
  homeWinProbability: number;
  highlights: Highlight[];
  playerPerformances: PlayerPerformance[];
}

export interface SeriesResult {
  winnerId: string;
  loserId: string;
  scoreHome: number;  // series wins for home (e.g. 2 in MD3, 3 in MD5)
  scoreAway: number;  // series wins for away
  games: MatchResult[];
  highlights: Highlight[];  // combined from all games
}

export interface PlayerStateUpdate {
  playerId: string;
  formDelta: number;
  moraleDelta: number;
  fatigueDelta: number;
  xpGained: number;
}

export interface TournamentInput {
  teams: TeamSnapshot[];
  format: 'groups_then_knockout' | 'single_elimination';
  groupCount?: number;
  teamsPerGroup?: number;
  advancePerGroup?: number;
}

export interface TournamentMatchResult {
  teamAId: string;
  teamBId: string;
  stage: 'groups' | 'quarterfinals' | 'semifinals' | 'final';
  scoreA: number;
  scoreB: number;
  highlights: Highlight[];
}

export interface TournamentResult {
  matches: TournamentMatchResult[];
  finalStandings: { teamId: string; position: number }[];
}
