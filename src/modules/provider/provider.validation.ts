import { z } from 'zod';
import { ServiceAreaMode, DevicePlatform } from '../../shared/enums';

// ── Profile ────────────────────────────────────────────────
export const updateProviderProfileSchema = {
  body: z.object({
    fullName: z.string().min(1).max(100).optional(),
    email: z.string().email().max(255).optional(),
    address: z.string().max(500).optional(),
    bio: z.string().max(500).optional(),
    hourlyRateDefault: z.number().min(0).optional(),
  }),
};

// ── Availability ───────────────────────────────────────────
export const updateAvailabilitySchema = {
  body: z.object({
    isAvailable: z.boolean(),
  }),
};

// ── Daily Schedule ─────────────────────────────────────────
export const setDailyScheduleSchema = {
  body: z.object({
    weekday: z.number().int().min(0).max(6),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:mm format'),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:mm format'),
    isEnabled: z.boolean(),
  }),
};

// ── KYC ────────────────────────────────────────────────────
export const submitKycSchema = {
  body: z.object({}).optional(),
};

export const verifyKycSchema = {
  params: z.object({
    providerId: z.string().uuid(),
  }),
  body: z.object({
    action: z.enum(['approve', 'reject']),
    adminNotes: z.string().max(1000).optional(),
  }),
};

// ── Service Area ───────────────────────────────────────────
export const updateServiceAreaValidationSchema = {
  body: z.object({
    mode: z.nativeEnum(ServiceAreaMode),
    longitude: z.number().min(-180).max(180).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    radiusKm: z.number().min(0.5).max(100).optional(),
    displayAddress: z.string().max(500).optional(),
  }),
};

// ── Device Registration ────────────────────────────────────
export const registerProviderDeviceSchema = {
  body: z.object({
    deviceFingerprintHash: z.string().min(1).max(512),
    deviceMeta: z.object({
      platform: z.nativeEnum(DevicePlatform),
      osName: z.string().max(100).optional(),
      osVersion: z.string().max(50).optional(),
      deviceModel: z.string().max(100).optional(),
      deviceManufacturer: z.string().max(100).optional(),
      appVersion: z.string().max(50).optional(),
      screenResolution: z.string().max(50).optional(),
      language: z.string().max(20).optional(),
      timezone: z.string().max(100).optional(),
      isEmulator: z.boolean().optional(),
      isRooted: z.boolean().optional(),
      isVpn: z.boolean().optional(),
    }),
  }),
};

export const listProviderDevicesSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
};

export const getProviderDeviceSchema = {
  params: z.object({
    deviceFingerprintHash: z.string().min(1),
  }),
};
