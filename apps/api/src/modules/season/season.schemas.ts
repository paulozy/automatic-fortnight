import { z } from 'zod';

export const chooseLeagueSchema = z.object({
  regionSlug: z.string().min(1),
  teamName: z.string().min(2).max(30),
});

export type ChooseLeagueInput = z.infer<typeof chooseLeagueSchema>;
