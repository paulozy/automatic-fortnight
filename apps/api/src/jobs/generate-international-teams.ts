import prisma from '../shared/prisma.js';

const REGION_ATTRIBUTE_RANGES: Record<string, { tech: [number, number]; mental: [number, number] }> = {
  lck: { tech: [72, 92], mental: [70, 90] },
  lpl: { tech: [70, 90], mental: [65, 85] },
  lec: { tech: [65, 85], mental: [60, 80] },
  lcs: { tech: [62, 82], mental: [58, 78] },
};

const INTERNATIONAL_TEAM_POOLS: Record<string, { name: string; gameStyle: string }[]> = {
  lck: [
    { name: 'T1', gameStyle: 'balanced' },
    { name: 'Gen.G', gameStyle: 'teamfight' },
    { name: 'Hanwha Life', gameStyle: 'aggressive' },
    { name: 'DRX', gameStyle: 'balanced' },
  ],
  lpl: [
    { name: 'JDG', gameStyle: 'aggressive' },
    { name: 'Bilibili Gaming', gameStyle: 'teamfight' },
    { name: 'Top Esports', gameStyle: 'aggressive' },
    { name: 'Weibo Gaming', gameStyle: 'splitpush' },
  ],
  lec: [
    { name: 'G2 Esports', gameStyle: 'aggressive' },
    { name: 'Fnatic', gameStyle: 'teamfight' },
    { name: 'MAD Lions', gameStyle: 'balanced' },
  ],
  lcs: [
    { name: 'Cloud9', gameStyle: 'balanced' },
    { name: 'Team Liquid', gameStyle: 'teamfight' },
    { name: 'FlyQuest', gameStyle: 'aggressive' },
  ],
};

const NICKNAME_POOLS: Record<string, string[]> = {
  lck: ['Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 'Chovy', 'Peyz', 'Lehends', 'Doran', 'Peanut', 'Zeka', 'Viper', 'Delight', 'Kiin', 'Canyon'],
  lpl: ['Bin', 'Kanavi', 'Knight', 'Ruler', 'ON', 'Breathe', 'Xun', 'Yagao', 'Elk', 'Hang', 'TheShy', 'Tarzan', 'Scout', 'JackeyLove', 'Meiko'],
  lec: ['BrokenBlade', 'Jankos', 'Caps', 'Hans Sama', 'Mikyx', 'Elyoya', 'Humanoid', 'Comp', 'Hylissang', 'Odoamne'],
  lcs: ['Fudge', 'Blaber', 'Jojopyun', 'Berserker', 'Vulcan', 'Impact', 'Santorin', 'Bjergsen', 'Yeon', 'CoreJJ'],
};

const REGION_NATIONALITY: Record<string, string> = {
  lck: 'KR',
  lpl: 'CN',
  lec: 'EU',
  lcs: 'NA',
};

const POSITIONS = ['top', 'jungle', 'mid', 'adc', 'support'] as const;

function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomInFaixa(range: [number, number], seedBonus: number): number {
  const [min, max] = range;
  const span = max - min;
  const adjustedMin = Math.round(min + span * seedBonus * 0.5);
  const adjustedMax = Math.round(min + span * (0.5 + seedBonus * 0.5));
  return randomInRange(
    Math.max(min, adjustedMin),
    Math.min(max, adjustedMax),
  );
}

export interface GenerateTeamOptions {
  seasonId: string;
  leagueId: string;
  regionSlug: string;
  seed: number;
  tournamentId: string;
}

// Track used nicknames per tournament to avoid duplicates
const usedNicknamesPerTournament = new Map<string, Set<string>>();

function pickNickname(tournamentId: string, regionSlug: string): string {
  if (!usedNicknamesPerTournament.has(tournamentId)) {
    usedNicknamesPerTournament.set(tournamentId, new Set());
  }
  const used = usedNicknamesPerTournament.get(tournamentId)!;
  const pool = NICKNAME_POOLS[regionSlug] ?? [];

  for (const nick of pool) {
    if (!used.has(nick)) {
      used.add(nick);
      return nick;
    }
  }

  // Fallback if pool exhausted
  const fallback = `${regionSlug.toUpperCase()}_Player${used.size + 1}`;
  used.add(fallback);
  return fallback;
}

export function clearNicknameCache(tournamentId: string): void {
  usedNicknamesPerTournament.delete(tournamentId);
}

export async function generateInternationalTeam(options: GenerateTeamOptions) {
  const pool = INTERNATIONAL_TEAM_POOLS[options.regionSlug];
  if (!pool) throw new Error(`Unknown region: ${options.regionSlug}`);

  const teamDef = pool[(options.seed - 1) % pool.length];
  const ranges = REGION_ATTRIBUTE_RANGES[options.regionSlug];
  const seedBonus = options.seed === 1 ? 0.6 : 0.3;

  const team = await prisma.team.create({
    data: {
      leagueId: options.leagueId,
      name: teamDef.name,
      isAi: true,
      gameStyle: teamDef.gameStyle,
      synergy: randomInRange(8, 14),
      monthsTogether: randomInRange(6, 12),
      budget: 0,
    },
  });

  for (const position of POSITIONS) {
    await prisma.player.create({
      data: {
        teamId: team.id,
        nickname: pickNickname(options.tournamentId, options.regionSlug),
        nationality: REGION_NATIONALITY[options.regionSlug],
        position,
        age: randomInRange(19, 25),
        potential: options.seed === 1 ? 'S' : 'A',
        earlyGame: randomInFaixa(ranges.tech, seedBonus),
        midGame: randomInFaixa(ranges.tech, seedBonus),
        lateGame: randomInFaixa(ranges.tech, seedBonus),
        consistency: randomInFaixa(ranges.tech, seedBonus),
        adaptation: randomInFaixa(ranges.tech, seedBonus),
        mentality: randomInFaixa(ranges.mental, seedBonus),
        leadership: randomInFaixa(ranges.mental, seedBonus),
        coachability: randomInFaixa(ranges.mental, seedBonus),
        lanExperience: randomInFaixa(ranges.mental, seedBonus + 0.1),
        form: randomInRange(5, 8),
        morale: randomInRange(6, 9),
        fatigue: 0,
        xp: randomInRange(100, 500),
        isStarter: true,
        marketValue: 0,
        isFreeAgent: false,
      },
    });
  }

  const participant = await prisma.tournamentParticipant.create({
    data: {
      tournamentId: options.tournamentId,
      teamId: team.id,
      regionSlug: options.regionSlug,
      seed: options.seed,
    },
  });

  return { team, participant };
}
