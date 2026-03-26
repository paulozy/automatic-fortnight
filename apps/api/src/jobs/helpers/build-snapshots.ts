import type { TeamSnapshot, PlayerSnapshot } from '@oesm/simulation-engine';
import type { GameStyle, Position } from '@oesm/shared-types';

export type PlayerFromPrisma = {
  id: string;
  nickname: string;
  position: string;
  earlyGame: number;
  midGame: number;
  lateGame: number;
  consistency: number;
  adaptation: number;
  mentality: number;
  leadership: number;
  coachability: number;
  lanExperience: number;
  form: number;
  morale: number;
  fatigue: number;
  xp: number;
};

export type TeamWithPlayers = {
  id: string;
  name: string;
  gameStyle: string;
  synergy: number;
  monthsTogether: number;
  players: PlayerFromPrisma[];
};

export function buildPlayerSnapshot(player: PlayerFromPrisma): PlayerSnapshot {
  return {
    id: player.id,
    nickname: player.nickname,
    position: player.position as Position,
    earlyGame: player.earlyGame,
    midGame: player.midGame,
    lateGame: player.lateGame,
    consistency: player.consistency,
    adaptation: player.adaptation,
    mentality: player.mentality,
    leadership: player.leadership,
    coachability: player.coachability,
    lanExperience: player.lanExperience,
    form: player.form,
    morale: player.morale,
    fatigue: player.fatigue,
    xp: player.xp,
  };
}

export function buildTeamSnapshot(team: TeamWithPlayers): TeamSnapshot {
  return {
    id: team.id,
    name: team.name,
    gameStyle: team.gameStyle as GameStyle,
    synergy: team.synergy,
    monthsTogether: team.monthsTogether,
    players: team.players.map((p) => buildPlayerSnapshot(p)),
  };
}
