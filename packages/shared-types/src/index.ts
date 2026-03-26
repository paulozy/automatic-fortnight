// Shared types — será expandido nas próximas fases
export type Position = 'top' | 'jungle' | 'mid' | 'adc' | 'support';
export type GameStyle = 'aggressive' | 'balanced' | 'teamfight' | 'splitpush';
export type Potential = 'C' | 'B' | 'A' | 'S' | 'S_PLUS';
export type RegionTier = 'major' | 'minor';
export type SeasonStatus = 'active' | 'finished';
export type SplitStatus = 'scheduled' | 'regular' | 'playoffs' | 'finished';
export type MatchStatus = 'scheduled' | 'finished';
export type TournamentStatus = 'scheduled' | 'groups' | 'playoffs' | 'finished';
export type TournamentType = 'international' | 'regional_cup';
export type TournamentStage = 'groups' | 'quarterfinals' | 'semifinals' | 'final';
export type TransferType = 'direct' | 'free_agent' | 'loan';
export type MissionDifficulty = 'easy' | 'medium' | 'hard';
export type MissionStatus = 'active' | 'completed' | 'claimed';
export type HighlightPhase = 'early' | 'mid' | 'late' | 'negative';
