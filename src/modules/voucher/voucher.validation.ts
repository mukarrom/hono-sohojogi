import { z } from 'zod';

export const applyVoucherSchema = {
  body: z.object({
    code: z.string().min(1, 'Voucher code is required').trim(),
  }),
};
