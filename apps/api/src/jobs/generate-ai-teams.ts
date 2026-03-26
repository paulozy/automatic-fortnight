import prisma from '../shared/prisma.js';

interface AiTeamTemplate {
  name: string;
  gameStyle: string;
  budget: number;
  playerTemplates: {
    nickname: string;
    nationality: string;
    position: string;
    age: number;
    potential: string;
    techRange: [number, number];
    mentalRange: [number, number];
  }[];
}

const CBLOL_TEAM_POOL: AiTeamTemplate[] = [
  {
    name: 'LOUD',
    gameStyle: 'aggressive',
    budget: 600000,
    playerTemplates: [
      { nickname: 'Robo', nationality: 'BR', position: 'top', age: 23, potential: 'A', techRange: [66, 76], mentalRange: [58, 75] },
      { nickname: 'Croc', nationality: 'KR', position: 'jungle', age: 22, potential: 'S', techRange: [72, 82], mentalRange: [58, 76] },
      { nickname: 'tinowns', nationality: 'BR', position: 'mid', age: 27, potential: 'A', techRange: [70, 80], mentalRange: [63, 82] },
      { nickname: 'Route', nationality: 'KR', position: 'adc', age: 24, potential: 'S', techRange: [68, 84], mentalRange: [56, 74] },
      { nickname: 'Csjn', nationality: 'BR', position: 'support', age: 22, potential: 'A', techRange: [66, 78], mentalRange: [38, 78] },
    ],
  },
  {
    name: 'paiN Gaming',
    gameStyle: 'balanced',
    budget: 550000,
    playerTemplates: [
      { nickname: 'Wizer', nationality: 'BR', position: 'top', age: 25, potential: 'A', techRange: [66, 76], mentalRange: [64, 76] },
      { nickname: 'CarioK', nationality: 'BR', position: 'jungle', age: 23, potential: 'A', techRange: [66, 78], mentalRange: [60, 76] },
      { nickname: 'dyNquedo', nationality: 'BR', position: 'mid', age: 21, potential: 'S', techRange: [69, 80], mentalRange: [52, 82] },
      { nickname: 'Titan', nationality: 'BR', position: 'adc', age: 24, potential: 'A', techRange: [66, 80], mentalRange: [56, 74] },
      { nickname: 'Kuri', nationality: 'BR', position: 'support', age: 22, potential: 'A', techRange: [64, 74], mentalRange: [64, 78] },
    ],
  },
  {
    name: 'FURIA',
    gameStyle: 'aggressive',
    budget: 580000,
    playerTemplates: [
      { nickname: 'Guigo', nationality: 'BR', position: 'top', age: 22, potential: 'A', techRange: [64, 76], mentalRange: [52, 78] },
      { nickname: 'Tsjr', nationality: 'BR', position: 'jungle', age: 21, potential: 'S', techRange: [64, 78], mentalRange: [48, 80] },
      { nickname: 'Tutsz', nationality: 'BR', position: 'mid', age: 20, potential: 'S', techRange: [66, 80], mentalRange: [48, 84] },
      { nickname: 'Ayu', nationality: 'BR', position: 'adc', age: 21, potential: 'A', techRange: [66, 78], mentalRange: [46, 76] },
      { nickname: 'JoJo', nationality: 'BR', position: 'support', age: 22, potential: 'A', techRange: [64, 74], mentalRange: [62, 74] },
    ],
  },
  {
    name: 'RED Canids',
    gameStyle: 'teamfight',
    budget: 520000,
    playerTemplates: [
      { nickname: 'Yuri', nationality: 'BR', position: 'top', age: 23, potential: 'B', techRange: [62, 74], mentalRange: [56, 72] },
      { nickname: 'Aegis', nationality: 'BR', position: 'jungle', age: 24, potential: 'A', techRange: [64, 74], mentalRange: [62, 74] },
      { nickname: 'Grevthar', nationality: 'BR', position: 'mid', age: 22, potential: 'A', techRange: [64, 76], mentalRange: [50, 78] },
      { nickname: 'Brance', nationality: 'BR', position: 'adc', age: 25, potential: 'A', techRange: [64, 78], mentalRange: [60, 76] },
      { nickname: 'Avsjr', nationality: 'BR', position: 'support', age: 23, potential: 'B', techRange: [62, 70], mentalRange: [64, 74] },
    ],
  },
  {
    name: 'INTZ',
    gameStyle: 'balanced',
    budget: 480000,
    playerTemplates: [
      { nickname: 'Hauz', nationality: 'BR', position: 'top', age: 24, potential: 'B', techRange: [60, 72], mentalRange: [60, 72] },
      { nickname: 'Shini', nationality: 'BR', position: 'jungle', age: 22, potential: 'A', techRange: [62, 74], mentalRange: [50, 76] },
      { nickname: 'Envy', nationality: 'BR', position: 'mid', age: 21, potential: 'A', techRange: [62, 76], mentalRange: [48, 80] },
      { nickname: 'Micao', nationality: 'BR', position: 'adc', age: 25, potential: 'B', techRange: [62, 76], mentalRange: [58, 72] },
      { nickname: 'RedBert', nationality: 'BR', position: 'support', age: 26, potential: 'B', techRange: [60, 72], mentalRange: [58, 74] },
    ],
  },
  {
    name: 'Fluxo',
    gameStyle: 'splitpush',
    budget: 500000,
    playerTemplates: [
      { nickname: 'Axcel', nationality: 'BR', position: 'top', age: 21, potential: 'A', techRange: [62, 74], mentalRange: [48, 80] },
      { nickname: 'Goot', nationality: 'BR', position: 'jungle', age: 23, potential: 'B', techRange: [62, 72], mentalRange: [56, 72] },
      { nickname: 'Disamis', nationality: 'BR', position: 'mid', age: 22, potential: 'A', techRange: [64, 78], mentalRange: [48, 78] },
      { nickname: 'Trigo', nationality: 'BR', position: 'adc', age: 20, potential: 'S', techRange: [62, 78], mentalRange: [42, 84] },
      { nickname: 'Damage', nationality: 'BR', position: 'support', age: 24, potential: 'B', techRange: [62, 72], mentalRange: [62, 72] },
    ],
  },
  {
    name: 'Liberty',
    gameStyle: 'balanced',
    budget: 470000,
    playerTemplates: [
      { nickname: 'Chayo', nationality: 'BR', position: 'top', age: 22, potential: 'B', techRange: [60, 70], mentalRange: [52, 74] },
      { nickname: 'Caju', nationality: 'BR', position: 'jungle', age: 23, potential: 'B', techRange: [60, 70], mentalRange: [54, 72] },
      { nickname: 'Msjr', nationality: 'BR', position: 'mid', age: 21, potential: 'A', techRange: [62, 74], mentalRange: [46, 80] },
      { nickname: 'Flare', nationality: 'BR', position: 'adc', age: 22, potential: 'B', techRange: [62, 74], mentalRange: [50, 74] },
      { nickname: 'Nysjr', nationality: 'BR', position: 'support', age: 24, potential: 'B', techRange: [60, 70], mentalRange: [60, 70] },
    ],
  },
  {
    name: 'KaBuM! eSports',
    gameStyle: 'teamfight',
    budget: 460000,
    playerTemplates: [
      { nickname: 'Parang', nationality: 'KR', position: 'top', age: 24, potential: 'A', techRange: [64, 74], mentalRange: [56, 70] },
      { nickname: 'Ranger', nationality: 'BR', position: 'jungle', age: 25, potential: 'B', techRange: [60, 70], mentalRange: [60, 72] },
      { nickname: 'Haelus', nationality: 'BR', position: 'mid', age: 21, potential: 'A', techRange: [60, 74], mentalRange: [44, 80] },
      { nickname: 'NetoJr', nationality: 'BR', position: 'adc', age: 23, potential: 'B', techRange: [62, 76], mentalRange: [52, 70] },
      { nickname: 'Rhuckz', nationality: 'PT', position: 'support', age: 27, potential: 'B', techRange: [60, 74], mentalRange: [56, 76] },
    ],
  },
  {
    name: 'MIBR',
    gameStyle: 'balanced',
    budget: 500000,
    playerTemplates: [
      { nickname: 'Spark', nationality: 'BR', position: 'top', age: 22, potential: 'A', techRange: [64, 72], mentalRange: [50, 76] },
      { nickname: 'Josedeodo', nationality: 'PE', position: 'jungle', age: 24, potential: 'A', techRange: [64, 76], mentalRange: [62, 74] },
      { nickname: 'Kami', nationality: 'BR', position: 'mid', age: 20, potential: 'S', techRange: [60, 78], mentalRange: [42, 84] },
      { nickname: 'Ceos', nationality: 'BR', position: 'adc', age: 23, potential: 'A', techRange: [64, 78], mentalRange: [52, 74] },
      { nickname: 'Tsjr', nationality: 'BR', position: 'support', age: 23, potential: 'B', techRange: [62, 70], mentalRange: [64, 72] },
    ],
  },
  {
    name: 'Los Grandes',
    gameStyle: 'aggressive',
    budget: 450000,
    playerTemplates: [
      { nickname: 'Szsjr', nationality: 'BR', position: 'top', age: 20, potential: 'A', techRange: [58, 68], mentalRange: [42, 82] },
      { nickname: 'Lemsjr', nationality: 'BR', position: 'jungle', age: 21, potential: 'A', techRange: [58, 72], mentalRange: [46, 78] },
      { nickname: 'Fsjr', nationality: 'BR', position: 'mid', age: 19, potential: 'S', techRange: [56, 72], mentalRange: [40, 86] },
      { nickname: 'Guisjr', nationality: 'BR', position: 'adc', age: 20, potential: 'A', techRange: [60, 74], mentalRange: [44, 80] },
      { nickname: 'Thsjr', nationality: 'BR', position: 'support', age: 21, potential: 'B', techRange: [58, 68], mentalRange: [56, 76] },
    ],
  },
];

function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export async function generateAiTeamsForLeague(
  leagueId: string,
  userTeamName?: string,
): Promise<void> {
  const templates = CBLOL_TEAM_POOL.filter((t) => t.name !== userTeamName);
  const teamsToCreate = templates.slice(0, 9);

  for (const template of teamsToCreate) {
    const team = await prisma.team.create({
      data: {
        leagueId,
        name: template.name,
        isAi: true,
        budget: template.budget,
        gameStyle: template.gameStyle,
        synergy: randomInRange(3, 8),
        monthsTogether: randomInRange(3, 12),
      },
    });

    for (const pt of template.playerTemplates) {
      await prisma.player.create({
        data: {
          teamId: team.id,
          nickname: pt.nickname,
          nationality: pt.nationality,
          position: pt.position,
          age: pt.age,
          potential: pt.potential,
          earlyGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          midGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          lateGame: randomInRange(pt.techRange[0], pt.techRange[1]),
          consistency: randomInRange(pt.techRange[0], pt.techRange[1]),
          adaptation: randomInRange(pt.techRange[0], pt.techRange[1]),
          mentality: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          leadership: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          coachability: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          lanExperience: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
          form: 5,
          morale: 7,
          fatigue: 0,
          xp: 0,
          marketValue: randomInRange(100000, 250000),
          isFreeAgent: false,
          isStarter: true,
        },
      });
    }
  }
}

const DEFAULT_USER_PLAYER_TEMPLATES = [
  { position: 'top', nickname: 'TopStar', techRange: [55, 70] as [number, number], mentalRange: [50, 65] as [number, number] },
  { position: 'jungle', nickname: 'JglKing', techRange: [55, 70] as [number, number], mentalRange: [50, 65] as [number, number] },
  { position: 'mid', nickname: 'MidLaner', techRange: [55, 70] as [number, number], mentalRange: [50, 65] as [number, number] },
  { position: 'adc', nickname: 'ADCarry', techRange: [55, 70] as [number, number], mentalRange: [50, 65] as [number, number] },
  { position: 'support', nickname: 'SupHero', techRange: [55, 70] as [number, number], mentalRange: [50, 65] as [number, number] },
];

export async function generateUserTeamPlayers(teamId: string): Promise<void> {
  for (const pt of DEFAULT_USER_PLAYER_TEMPLATES) {
    await prisma.player.create({
      data: {
        teamId,
        nickname: pt.nickname,
        nationality: 'BR',
        position: pt.position,
        age: randomInRange(19, 24),
        potential: 'B',
        earlyGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        midGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        lateGame: randomInRange(pt.techRange[0], pt.techRange[1]),
        consistency: randomInRange(pt.techRange[0], pt.techRange[1]),
        adaptation: randomInRange(pt.techRange[0], pt.techRange[1]),
        mentality: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        leadership: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        coachability: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        lanExperience: randomInRange(pt.mentalRange[0], pt.mentalRange[1]),
        form: 5,
        morale: 7,
        fatigue: 0,
        xp: 0,
        marketValue: randomInRange(80000, 150000),
        isFreeAgent: false,
        isStarter: true,
      },
    });
  }
}
