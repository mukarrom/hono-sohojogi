import { z } from 'zod';

export const providerIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Provider ID is required'),
  }),
};

export const providerApprovalSchema = {
  params: z.object({
    id: z.string().min(1, 'Provider ID is required'),
  }),
  body: z.object({
    adminNotes: z.string().optional(),
  }),
};

export const issueVoucherSchema = {
  body: z.object({
    userId: z.string().min(1, 'User ID is required'),
    amount: z.number().min(1, 'Amount must be at least 1'),
    reason: z.string().min(1, 'Reason is required'),
    expiresInDays: z.number().int().min(1, 'Expiry must be at least 1 day'),
  }),
};
