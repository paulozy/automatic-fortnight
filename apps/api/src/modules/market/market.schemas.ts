import { z } from 'zod';

// --- Query para listar jogadores no mercado ---
export const listMarketPlayersQuerySchema = z.object({
  position: z.enum(['top', 'jungle', 'mid', 'adc', 'support']).optional(),
  minOverall: z.coerce.number().int().min(1).max(100).optional(),
  maxOverall: z.coerce.number().int().min(1).max(100).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListMarketPlayersQuery = z.infer<typeof listMarketPlayersQuerySchema>;

// --- Compra de jogador ---
export const buyPlayerSchema = z.object({
  playerId: z.string().uuid(),
});

export type BuyPlayerInput = z.infer<typeof buyPlayerSchema>;

// --- Colocar jogador à venda ---
export const sellPlayerSchema = z.object({
  playerId: z.string().uuid(),
  askingPrice: z.number().int().min(0),
});

export type SellPlayerInput = z.infer<typeof sellPlayerSchema>;

// --- Dispensar jogador ---
export const releasePlayerSchema = z.object({
  playerId: z.string().uuid(),
});

export type ReleasePlayerInput = z.infer<typeof releasePlayerSchema>;
