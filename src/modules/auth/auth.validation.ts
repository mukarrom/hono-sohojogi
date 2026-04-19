import { z } from 'zod';
import { UserRole } from '../../shared/enums';

const mobileRegex = /^01[3-9]\d{8}$/;

export const requestOtpSchema = {
  body: z.object({
    mobile: z
      .string()
      .regex(mobileRegex, 'Invalid BD mobile number (01[3-9]XXXXXXXX)'),
    role: z.nativeEnum(UserRole).optional(),
  }),
};

export const verifyOtpSchema = {
  body: z.object({
    mobile: z
      .string()
      .regex(mobileRegex, 'Invalid BD mobile number (01[3-9]XXXXXXXX)'),
    otp: z
      .string()
      .length(6, 'OTP must be exactly 6 digits')
      .regex(/^\d{6}$/, 'OTP must contain only digits'),
    role: z.nativeEnum(UserRole).optional(),
  }),
};

export const refreshTokenSchema = {
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
};

export const logoutSchema = {
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
};
