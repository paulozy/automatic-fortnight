import { z } from 'zod';

export const leagueIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const splitParamSchema = z.object({
  id: z.string().uuid(),
  splitNumber: z.coerce.number().int().min(1).max(3),
});
