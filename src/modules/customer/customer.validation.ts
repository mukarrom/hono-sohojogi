import { z } from 'zod';

// ── Update own profile ────────────────────────────────────
export const updateCustomerProfileSchema = {
  body: z.object({
    email: z.string().email().optional(),
    pushNotificationEnabled: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional(),
  }),
};

// ── Admin: customer ID param ──────────────────────────────
export const customerIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Customer ID is required'),
  }),
};

// ── Admin: change customer active status ──────────────────
export const changeCustomerStatusSchema = {
  params: z.object({
    id: z.string().min(1, 'Customer ID is required'),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
};
