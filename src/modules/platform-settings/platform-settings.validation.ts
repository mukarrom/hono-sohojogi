import { z } from 'zod';

export const updateSettingSchema = {
  params: z.object({
    key: z.string().min(1, 'Setting key is required'),
  }),
  body: z.object({
    value: z.number({ message: 'Value must be a number' }),
  }),
};

export const getSettingByKeySchema = {
  params: z.object({
    key: z.string().min(1, 'Setting key is required'),
  }),
};
