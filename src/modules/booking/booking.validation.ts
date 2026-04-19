import { z } from 'zod';
import { BookingStatus } from '../../shared/enums';

export const createBookingSchema = {
  body: z.object({
    serviceId: z.string().uuid('Invalid service ID'),
    scheduledAt: z.string().datetime({ message: 'Must be a valid ISO date string' }),
    quantity: z.number().int().min(1, 'Quantity must be at least 1'),
    serviceAddress: z.object({
      label: z.string().min(1, 'Label is required'),
      area: z.string().min(1, 'Area is required'),
      city: z.string().min(1, 'City is required'),
      longitude: z.number().min(-180).max(180).optional(),
      latitude: z.number().min(-90).max(90).optional(),
    }),
  }),
};

export const bookingIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid booking ID'),
  }),
};

export const cancelBookingSchema = {
  params: z.object({
    id: z.string().uuid('Invalid booking ID'),
  }),
  body: z.object({
    reason: z.string().max(500).optional(),
  }),
};

export const verifyPinSchema = {
  params: z.object({
    id: z.string().uuid('Invalid booking ID'),
  }),
  body: z.object({
    pin: z
      .string()
      .length(4, 'PIN must be exactly 4 digits')
      .regex(/^\d{4}$/, 'PIN must contain only digits'),
  }),
};

export const requestExtensionSchema = {
  params: z.object({
    id: z.string().uuid('Invalid booking ID'),
  }),
  body: z.object({
    extraQuantity: z.number().int().min(1, 'Extra quantity must be at least 1'),
  }),
};

export const listBookingsSchema = {
  query: z.object({
    status: z.nativeEnum(BookingStatus).optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10).optional(),
  }),
};
