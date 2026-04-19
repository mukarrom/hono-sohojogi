import { z } from 'zod';
import { PaymentGateway, PaymentType } from '../../shared/enums';

export const initiatePaymentSchema = {
  body: z.object({
    bookingId: z.string().min(1, 'Booking ID is required'),
    gateway: z.nativeEnum(PaymentGateway),
    type: z.nativeEnum(PaymentType),
    idempotencyKey: z.string().min(1, 'Idempotency key is required'),
  }),
};

export const paymentIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Payment ID is required'),
  }),
};
