import { z } from 'zod';

const labelEnum = z.enum(['home', 'office', 'other']);

// ── Create Address ──────────────────────────────────────
export const createAddressSchema = {
  body: z.object({
    label: labelEnum.optional(),
    address: z.string().min(1).max(500),
    longitude: z.number().min(-180).max(180),
    latitude: z.number().min(-90).max(90),
    instructions: z.string().max(300).optional(),
  }),
};

// ── Update Address ──────────────────────────────────────
export const updateAddressSchema = {
  params: z.object({
    id: z.string().min(1, 'Address ID is required'),
  }),
  body: z.object({
    label: labelEnum.optional(),
    address: z.string().min(1).max(500).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    instructions: z.string().max(300).optional(),
  }),
};

// ── Address ID Param ────────────────────────────────────
export const addressIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Address ID is required'),
  }),
};
