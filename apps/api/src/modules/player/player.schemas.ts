import { z } from 'zod';

export const playerIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const listPlayersQuerySchema = z.object({
  position: z.enum(['top', 'jungle', 'mid', 'adc', 'support']).optional(),
  freeAgent: z.coerce.boolean().optional(),
  minOverall: z.coerce.number().int().min(1).max(100).optional(),
  maxOverall: z.coerce.number().int().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListPlayersQuery = z.infer<typeof listPlayersQuerySchema>;
