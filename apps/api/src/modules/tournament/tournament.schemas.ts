import { z } from 'zod';

export const tournamentIdParam = z.object({
  id: z.string().uuid(),
});

export type TournamentIdParam = z.infer<typeof tournamentIdParam>;
