import { z } from 'zod';
import { UserRole } from '../../shared/enums';

export const updateProfileSchema = {
  body: z.object({
    fullName: z
      .string()
      .max(100, 'Full name must be at most 100 characters')
      .optional(),
    fcmToken: z.string().optional(),
  }),
};

export const userIdParamSchema = {
  params: z.object({
    userId: z.string().uuid('Invalid user ID format'),
  }),
};

export const assignRoleSchema = {
  params: z.object({
    userId: z.string().uuid('Invalid user ID format'),
  }),
  body: z.object({
    role: z.nativeEnum(UserRole, { message: 'Invalid role' }),
  }),
};
