import { z } from 'zod';

export const searchProvidersSchema = {
  query: z.object({
    categoryId: z.string().uuid().optional(),
    longitude: z.coerce.number().min(-180).max(180),
    latitude: z.coerce.number().min(-90).max(90),
    radiusKm: z.coerce.number().min(0.5).max(200).default(20).optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10).optional(),
  }),
};

export const getProviderDetailSchema = {
  params: z.object({
    id: z.string().uuid('Invalid provider ID'),
  }),
};
