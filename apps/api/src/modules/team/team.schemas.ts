import { z } from 'zod';

export const updateStyleSchema = z.object({
  gameStyle: z.enum(['aggressive', 'balanced', 'teamfight', 'splitpush']),
});

export const updateLineupSchema = z.object({
  starters: z.array(z.string().uuid()).length(5, 'Must have exactly 5 starters'),
  subs: z.array(z.string().uuid()),
});

export const teamIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type UpdateStyleInput = z.infer<typeof updateStyleSchema>;
export type UpdateLineupInput = z.infer<typeof updateLineupSchema>;
