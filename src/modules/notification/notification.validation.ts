import { z } from 'zod';

export const notificationIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Notification ID is required'),
  }),
};
