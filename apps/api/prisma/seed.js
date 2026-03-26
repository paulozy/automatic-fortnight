"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
// ─── Times do CBLOL 2024/2025 ──────────────────────────────────────
const cblolTeams = [
    {
        name: 'LOUD',
        gameStyle: 'aggressive',
        budget: 600000,
        players: [
            { nickname: 'Robo', realName: 'Leonardo Souza', nationality: 'BR', position: 'top', age: 23, potential: 'A', earlyGame: 72, midGame: 70, lateGame: 68, consistency: 71, adaptation: 69, mentality: 73, leadership: 60, coachability: 72, lanExperience: 55, marketValue: 180000 },
            { nickname: 'Croc', realName: 'Park Jong-hoon', nationality: 'KR', position: 'jungle', age: 22, potential: 'S', earlyGame: 78, midGame: 76, lateGame: 72, consistency: 74, adaptation: 75, mentality: 70, leadership: 62, coachability: 74, lanExperience: 50, marketValue: 220000 },
            { nickname: 'tinowns', realName: 'Thiago Sartori', nationality: 'BR', position: 'mid', age: 27, potential: 'A', earlyGame: 74, midGame: 78, lateGame: 75, consistency: 76, adaptation: 72, mentality: 80, leadership: 78, coachability: 65, lanExperience: 75, marketValue: 200000 },
            { nickname: 'Route', realName: 'Moon Geom-su', nationality: 'KR', position: 'adc', age: 24, potential: 'S', earlyGame: 70, midGame: 75, lateGame: 82, consistency: 77, adaptation: 73, mentality: 72, leadership: 58, coachability: 70, lanExperience: 60, marketValue: 230000 },
            { nickname: 'Csjn', realName: 'Gabriel Fernandes', nationality: 'BR', position: 'support', age: 22, potential: 'A', earlyGame: 68, midGame: 72, lateGame: 70, consistency: 69, adaptation: 71, mentality: 68, leadership: 65, coachability: 76, lanExperience: 40, marketValue: 150000 },
        ],
    },
    {
        name: 'paiN Gaming',
        gameStyle: 'balanced',
        budget: 550000,
        players: [
            { nickname: 'Wizer', realName: 'Kellen Henrique', nationality: 'BR', position: 'top', age: 25, potential: 'A', earlyGame: 70, midGame: 72, lateGame: 74, consistency: 73, adaptation: 68, mentality: 75, leadership: 70, coachability: 68, lanExperience: 65, marketValue: 170000 },
            { nickname: 'CarioK', realName: 'Felipe Oliveira', nationality: 'BR', position: 'jungle', age: 23, potential: 'A', earlyGame: 75, midGame: 73, lateGame: 68, consistency: 70, adaptation: 72, mentality: 71, leadership: 63, coachability: 73, lanExperience: 50, marketValue: 175000 },
            { nickname: 'dyNquedo', realName: 'Davi Costa', nationality: 'BR', position: 'mid', age: 21, potential: 'S', earlyGame: 73, midGame: 76, lateGame: 74, consistency: 71, adaptation: 78, mentality: 68, leadership: 55, coachability: 80, lanExperience: 35, marketValue: 210000 },
            { nickname: 'Titan', realName: 'Thales Amorim', nationality: 'BR', position: 'adc', age: 24, potential: 'A', earlyGame: 68, midGame: 73, lateGame: 78, consistency: 75, adaptation: 70, mentality: 73, leadership: 60, coachability: 69, lanExperience: 55, marketValue: 185000 },
            { nickname: 'Kuri', realName: 'Pedro Henrique', nationality: 'BR', position: 'support', age: 22, potential: 'A', earlyGame: 66, midGame: 70, lateGame: 68, consistency: 72, adaptation: 70, mentality: 69, leadership: 68, coachability: 75, lanExperience: 40, marketValue: 140000 },
        ],
    },
    {
        name: 'FURIA',
        gameStyle: 'aggressive',
        budget: 580000,
        players: [
            { nickname: 'Guigo', realName: 'Guilherme Ruiz', nationality: 'BR', position: 'top', age: 22, potential: 'A', earlyGame: 71, midGame: 69, lateGame: 67, consistency: 68, adaptation: 73, mentality: 66, leadership: 55, coachability: 77, lanExperience: 35, marketValue: 155000 },
            { nickname: 'Tsjr', realName: 'Thiago Santos', nationality: 'BR', position: 'jungle', age: 21, potential: 'S', earlyGame: 76, midGame: 72, lateGame: 68, consistency: 67, adaptation: 74, mentality: 65, leadership: 52, coachability: 78, lanExperience: 30, marketValue: 190000 },
            { nickname: 'Tutsz', realName: 'Arthur Zampier', nationality: 'BR', position: 'mid', age: 20, potential: 'S', earlyGame: 74, midGame: 77, lateGame: 72, consistency: 68, adaptation: 76, mentality: 64, leadership: 50, coachability: 82, lanExperience: 25, marketValue: 200000 },
            { nickname: 'Ayu', realName: 'Andrey Vieira', nationality: 'BR', position: 'adc', age: 21, potential: 'A', earlyGame: 69, midGame: 72, lateGame: 76, consistency: 70, adaptation: 71, mentality: 67, leadership: 48, coachability: 75, lanExperience: 30, marketValue: 165000 },
            { nickname: 'JoJo', realName: 'Gabriel Dzelme', nationality: 'BR', position: 'support', age: 22, potential: 'A', earlyGame: 67, midGame: 71, lateGame: 69, consistency: 70, adaptation: 68, mentality: 70, leadership: 66, coachability: 73, lanExperience: 35, marketValue: 140000 },
        ],
    },
    {
        name: 'RED Canids',
        gameStyle: 'teamfight',
        budget: 520000,
        players: [
            { nickname: 'Yuri', realName: 'Yuri Santos', nationality: 'BR', position: 'top', age: 23, potential: 'B', earlyGame: 65, midGame: 68, lateGame: 72, consistency: 70, adaptation: 64, mentality: 68, leadership: 58, coachability: 70, lanExperience: 40, marketValue: 130000 },
            { nickname: 'Aegis', realName: 'Gabriel Costa', nationality: 'BR', position: 'jungle', age: 24, potential: 'A', earlyGame: 72, midGame: 70, lateGame: 66, consistency: 69, adaptation: 68, mentality: 72, leadership: 65, coachability: 67, lanExperience: 50, marketValue: 160000 },
            { nickname: 'Grevthar', realName: 'Gustavo Moura', nationality: 'BR', position: 'mid', age: 22, potential: 'A', earlyGame: 70, midGame: 74, lateGame: 71, consistency: 67, adaptation: 73, mentality: 66, leadership: 54, coachability: 76, lanExperience: 35, marketValue: 170000 },
            { nickname: 'Brance', realName: 'Rafael Costa', nationality: 'BR', position: 'adc', age: 25, potential: 'A', earlyGame: 67, midGame: 71, lateGame: 76, consistency: 74, adaptation: 66, mentality: 74, leadership: 62, coachability: 65, lanExperience: 55, marketValue: 175000 },
            { nickname: 'Avsjr', realName: 'Adriano Vieira', nationality: 'BR', position: 'support', age: 23, potential: 'B', earlyGame: 64, midGame: 68, lateGame: 66, consistency: 68, adaptation: 67, mentality: 67, leadership: 70, coachability: 72, lanExperience: 40, marketValue: 120000 },
        ],
    },
    {
        name: 'INTZ',
        gameStyle: 'balanced',
        budget: 480000,
        players: [
            { nickname: 'Hauz', realName: 'Bruno Farias', nationality: 'BR', position: 'top', age: 24, potential: 'B', earlyGame: 64, midGame: 66, lateGame: 70, consistency: 68, adaptation: 63, mentality: 70, leadership: 64, coachability: 67, lanExperience: 50, marketValue: 120000 },
            { nickname: 'Shini', realName: 'Mateus Silva', nationality: 'BR', position: 'jungle', age: 22, potential: 'A', earlyGame: 71, midGame: 68, lateGame: 65, consistency: 66, adaptation: 70, mentality: 63, leadership: 55, coachability: 74, lanExperience: 30, marketValue: 145000 },
            { nickname: 'Envy', realName: 'Henrique Araújo', nationality: 'BR', position: 'mid', age: 21, potential: 'A', earlyGame: 69, midGame: 72, lateGame: 70, consistency: 65, adaptation: 74, mentality: 62, leadership: 50, coachability: 78, lanExperience: 25, marketValue: 160000 },
            { nickname: 'Micao', realName: 'Gabriel Santos', nationality: 'BR', position: 'adc', age: 25, potential: 'B', earlyGame: 65, midGame: 69, lateGame: 73, consistency: 72, adaptation: 64, mentality: 71, leadership: 60, coachability: 63, lanExperience: 55, marketValue: 135000 },
            { nickname: 'RedBert', realName: 'Roberto Oliveira', nationality: 'BR', position: 'support', age: 26, potential: 'B', earlyGame: 63, midGame: 67, lateGame: 65, consistency: 70, adaptation: 62, mentality: 72, leadership: 72, coachability: 60, lanExperience: 60, marketValue: 115000 },
        ],
    },
    {
        name: 'Fluxo',
        gameStyle: 'splitpush',
        budget: 500000,
        players: [
            { nickname: 'Axcel', realName: 'Lucas Souza', nationality: 'BR', position: 'top', age: 21, potential: 'A', earlyGame: 68, midGame: 66, lateGame: 64, consistency: 65, adaptation: 72, mentality: 63, leadership: 50, coachability: 78, lanExperience: 25, marketValue: 140000 },
            { nickname: 'Goot', realName: 'Pedro Almeida', nationality: 'BR', position: 'jungle', age: 23, potential: 'B', earlyGame: 69, midGame: 67, lateGame: 64, consistency: 67, adaptation: 66, mentality: 68, leadership: 60, coachability: 70, lanExperience: 40, marketValue: 130000 },
            { nickname: 'Disamis', realName: 'Felipe Rocha', nationality: 'BR', position: 'mid', age: 22, potential: 'A', earlyGame: 71, midGame: 73, lateGame: 69, consistency: 66, adaptation: 75, mentality: 65, leadership: 52, coachability: 76, lanExperience: 30, marketValue: 165000 },
            { nickname: 'Trigo', realName: 'Thiago Moreira', nationality: 'BR', position: 'adc', age: 20, potential: 'S', earlyGame: 66, midGame: 70, lateGame: 75, consistency: 64, adaptation: 73, mentality: 62, leadership: 45, coachability: 82, lanExperience: 20, marketValue: 175000 },
            { nickname: 'Damage', realName: 'Daniel Guimarães', nationality: 'BR', position: 'support', age: 24, potential: 'B', earlyGame: 65, midGame: 69, lateGame: 67, consistency: 69, adaptation: 65, mentality: 70, leadership: 67, coachability: 68, lanExperience: 45, marketValue: 125000 },
        ],
    },
    {
        name: 'Liberty',
        gameStyle: 'balanced',
        budget: 470000,
        players: [
            { nickname: 'Chayo', realName: 'Carlos Henrique', nationality: 'BR', position: 'top', age: 22, potential: 'B', earlyGame: 63, midGame: 65, lateGame: 68, consistency: 66, adaptation: 64, mentality: 65, leadership: 55, coachability: 72, lanExperience: 30, marketValue: 115000 },
            { nickname: 'Caju', realName: 'Anderson Lima', nationality: 'BR', position: 'jungle', age: 23, potential: 'B', earlyGame: 67, midGame: 65, lateGame: 62, consistency: 65, adaptation: 66, mentality: 66, leadership: 58, coachability: 70, lanExperience: 35, marketValue: 120000 },
            { nickname: 'Msjr', realName: 'Marcos Junior', nationality: 'BR', position: 'mid', age: 21, potential: 'A', earlyGame: 68, midGame: 71, lateGame: 67, consistency: 64, adaptation: 73, mentality: 62, leadership: 48, coachability: 79, lanExperience: 20, marketValue: 150000 },
            { nickname: 'Flare', realName: 'Fernando Silva', nationality: 'BR', position: 'adc', age: 22, potential: 'B', earlyGame: 64, midGame: 67, lateGame: 72, consistency: 69, adaptation: 65, mentality: 66, leadership: 52, coachability: 71, lanExperience: 30, marketValue: 125000 },
            { nickname: 'Nysjr', realName: 'Lucas Ferreira', nationality: 'BR', position: 'support', age: 24, potential: 'B', earlyGame: 62, midGame: 66, lateGame: 64, consistency: 67, adaptation: 63, mentality: 68, leadership: 66, coachability: 67, lanExperience: 40, marketValue: 110000 },
        ],
    },
    {
        name: 'KaBuM! eSports',
        gameStyle: 'teamfight',
        budget: 460000,
        players: [
            { nickname: 'Parang', realName: 'Park Si-won', nationality: 'KR', position: 'top', age: 24, potential: 'A', earlyGame: 66, midGame: 69, lateGame: 71, consistency: 70, adaptation: 67, mentality: 69, leadership: 60, coachability: 66, lanExperience: 45, marketValue: 140000 },
            { nickname: 'Ranger', realName: 'Ricardo Santos', nationality: 'BR', position: 'jungle', age: 25, potential: 'B', earlyGame: 68, midGame: 66, lateGame: 63, consistency: 68, adaptation: 64, mentality: 70, leadership: 65, coachability: 64, lanExperience: 50, marketValue: 125000 },
            { nickname: 'Haelus', realName: 'Hugo Alves', nationality: 'BR', position: 'mid', age: 21, potential: 'A', earlyGame: 67, midGame: 70, lateGame: 68, consistency: 63, adaptation: 72, mentality: 61, leadership: 47, coachability: 78, lanExperience: 20, marketValue: 145000 },
            { nickname: 'NetoJr', realName: 'Neto Junior', nationality: 'BR', position: 'adc', age: 23, potential: 'B', earlyGame: 65, midGame: 68, lateGame: 73, consistency: 71, adaptation: 64, mentality: 69, leadership: 56, coachability: 68, lanExperience: 40, marketValue: 130000 },
            { nickname: 'Rhuckz', realName: 'Marcos Correia', nationality: 'PT', position: 'support', age: 27, potential: 'B', earlyGame: 64, midGame: 68, lateGame: 66, consistency: 72, adaptation: 61, mentality: 75, leadership: 74, coachability: 58, lanExperience: 65, marketValue: 120000 },
        ],
    },
    {
        name: 'MIBR',
        gameStyle: 'balanced',
        budget: 500000,
        players: [
            { nickname: 'Spark', realName: 'Rodrigo Lima', nationality: 'BR', position: 'top', age: 22, potential: 'A', earlyGame: 67, midGame: 68, lateGame: 66, consistency: 66, adaptation: 70, mentality: 64, leadership: 53, coachability: 75, lanExperience: 30, marketValue: 140000 },
            { nickname: 'Josedeodo', realName: 'Brandon Villegas', nationality: 'PE', position: 'jungle', age: 24, potential: 'A', earlyGame: 73, midGame: 71, lateGame: 67, consistency: 70, adaptation: 72, mentality: 72, leadership: 68, coachability: 66, lanExperience: 60, marketValue: 185000 },
            { nickname: 'Kami', realName: 'Cristiano Santos', nationality: 'BR', position: 'mid', age: 20, potential: 'S', earlyGame: 70, midGame: 73, lateGame: 71, consistency: 63, adaptation: 76, mentality: 60, leadership: 45, coachability: 83, lanExperience: 15, marketValue: 180000 },
            { nickname: 'Ceos', realName: 'Carlos Eduardo', nationality: 'BR', position: 'adc', age: 23, potential: 'A', earlyGame: 67, midGame: 70, lateGame: 75, consistency: 70, adaptation: 68, mentality: 68, leadership: 55, coachability: 71, lanExperience: 35, marketValue: 155000 },
            { nickname: 'Tsjr', realName: 'Tiago Souza', nationality: 'BR', position: 'support', age: 23, potential: 'B', earlyGame: 64, midGame: 67, lateGame: 65, consistency: 68, adaptation: 66, mentality: 69, leadership: 68, coachability: 70, lanExperience: 35, marketValue: 120000 },
        ],
    },
    {
        name: 'Los Grandes',
        gameStyle: 'aggressive',
        budget: 450000,
        players: [
            { nickname: 'Szsjr', realName: 'Samuel Costa', nationality: 'BR', position: 'top', age: 20, potential: 'A', earlyGame: 64, midGame: 63, lateGame: 61, consistency: 60, adaptation: 70, mentality: 58, leadership: 44, coachability: 80, lanExperience: 15, marketValue: 120000 },
            { nickname: 'Lemsjr', realName: 'Leonardo Martins', nationality: 'BR', position: 'jungle', age: 21, potential: 'A', earlyGame: 68, midGame: 64, lateGame: 61, consistency: 62, adaptation: 69, mentality: 60, leadership: 50, coachability: 77, lanExperience: 20, marketValue: 130000 },
            { nickname: 'Fsjr', realName: 'Fernando Junior', nationality: 'BR', position: 'mid', age: 19, potential: 'S', earlyGame: 66, midGame: 69, lateGame: 65, consistency: 58, adaptation: 74, mentality: 56, leadership: 42, coachability: 84, lanExperience: 10, marketValue: 155000 },
            { nickname: 'Guisjr', realName: 'Guilherme Souza', nationality: 'BR', position: 'adc', age: 20, potential: 'A', earlyGame: 63, midGame: 66, lateGame: 71, consistency: 62, adaptation: 68, mentality: 60, leadership: 46, coachability: 79, lanExperience: 15, marketValue: 130000 },
            { nickname: 'Thsjr', realName: 'Thomas Junior', nationality: 'BR', position: 'support', age: 21, potential: 'B', earlyGame: 61, midGame: 64, lateGame: 63, consistency: 65, adaptation: 64, mentality: 63, leadership: 60, coachability: 74, lanExperience: 20, marketValue: 100000 },
        ],
    },
];
// ─── Calendário dos Splits ──────────────────────────────────────────
const splits = [
    { number: 1, startDay: 6, endDay: 55 },
    { number: 2, startDay: 71, endDay: 120 },
    { number: 3, startDay: 141, endDay: 215 },
];
// ─── Seed principal ─────────────────────────────────────────────────
async function main() {
    console.log('🌱 Iniciando seed do CBLOL...\n');
    // Limpa dados existentes (ordem importa por causa das FKs)
    await prisma.userMission.deleteMany();
    await prisma.mission.deleteMany();
    await prisma.dailyLogin.deleteMany();
    await prisma.tournamentMatchHighlight.deleteMany();
    await prisma.tournamentMatch.deleteMany();
    await prisma.tournamentParticipant.deleteMany();
    await prisma.tournament.deleteMany();
    await prisma.transfer.deleteMany();
    await prisma.matchHighlight.deleteMany();
    await prisma.match.deleteMany();
    await prisma.player.deleteMany();
    await prisma.team.deleteMany();
    await prisma.split.deleteMany();
    await prisma.league.deleteMany();
    await prisma.region.deleteMany();
    await prisma.season.deleteMany();
    await prisma.user.deleteMany();
    console.log('  ✓ Banco limpo');
    // Season
    const season = await prisma.season.create({
        data: { year: 1, status: 'active', currentDay: 1 },
    });
    console.log(`  ✓ Season criada: Year ${season.year}`);
    // Region
    const region = await prisma.region.create({
        data: { name: 'CBLOL', slug: 'cblol', tier: 'minor' },
    });
    console.log(`  ✓ Region criada: ${region.name}`);
    // League
    const league = await prisma.league.create({
        data: { seasonId: season.id, regionId: region.id, status: 'active' },
    });
    console.log(`  ✓ League criada (CBLOL Season 1)`);
    // Splits
    for (const s of splits) {
        await prisma.split.create({
            data: {
                leagueId: league.id,
                number: s.number,
                status: 'scheduled',
                startDay: s.startDay,
                endDay: s.endDay,
            },
        });
    }
    console.log(`  ✓ ${splits.length} Splits criados`);
    // Teams + Players
    let totalPlayers = 0;
    for (const teamData of cblolTeams) {
        const team = await prisma.team.create({
            data: {
                leagueId: league.id,
                name: teamData.name,
                isAi: true,
                budget: teamData.budget,
                gameStyle: teamData.gameStyle,
            },
        });
        for (const p of teamData.players) {
            await prisma.player.create({
                data: {
                    teamId: team.id,
                    nickname: p.nickname,
                    realName: p.realName,
                    nationality: p.nationality,
                    position: p.position,
                    age: p.age,
                    potential: p.potential,
                    earlyGame: p.earlyGame,
                    midGame: p.midGame,
                    lateGame: p.lateGame,
                    consistency: p.consistency,
                    adaptation: p.adaptation,
                    mentality: p.mentality,
                    leadership: p.leadership,
                    coachability: p.coachability,
                    lanExperience: p.lanExperience,
                    form: 5,
                    morale: 7,
                    fatigue: 0,
                    xp: 0,
                    marketValue: p.marketValue,
                    isFreeAgent: false,
                },
            });
            totalPlayers++;
        }
        console.log(`  ✓ ${teamData.name} — ${teamData.players.length} jogadores`);
    }
    console.log(`\n🎉 Seed concluído!`);
    console.log(`   Season: Year 1 (active, day 1)`);
    console.log(`   Region: CBLOL (minor)`);
    console.log(`   League: 1`);
    console.log(`   Splits: ${splits.length}`);
    console.log(`   Times: ${cblolTeams.length}`);
    console.log(`   Jogadores: ${totalPlayers}`);
}
main()
    .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
})
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=seed.js.map