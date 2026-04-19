import { z } from 'zod';

export const addToCartSchema = {
  body: z.object({
    serviceId: z.string().uuid('Invalid service ID'),
    quantity: z.number().int().min(1).max(30).default(1),
  }),
};

export const updateCartItemSchema = {
  params: z.object({
    itemId: z.string().uuid('Invalid item ID'),
  }),
  body: z.object({
    quantity: z.number().int().min(1).max(30),
  }),
};

export const removeCartItemSchema = {
  params: z.object({
    itemId: z.string().uuid('Invalid item ID'),
  }),
};
