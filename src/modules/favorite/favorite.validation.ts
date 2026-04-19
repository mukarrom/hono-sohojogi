import { z } from 'zod';

export const addFavoriteSchema = {
  body: z.object({
    providerId: z.string().uuid('Invalid provider ID'),
  }),
};

export const removeFavoriteSchema = {
  params: z.object({
    providerId: z.string().uuid('Invalid provider ID'),
  }),
};

export const checkFavoriteSchema = {
  params: z.object({
    providerId: z.string().uuid('Invalid provider ID'),
  }),
};
