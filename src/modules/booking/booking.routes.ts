import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import * as bookingController from './booking.controller';
import {
  createBookingSchema,
  bookingIdParamSchema,
  cancelBookingSchema,
  verifyPinSchema,
  requestExtensionSchema,
  listBookingsSchema,
} from './booking.validation';

const app = new Hono();

// All routes require authentication
app.use('*', authenticate);

// POST / — Create booking (CUSTOMER)
app.post(
  '/',
  authorize(UserRole.CUSTOMER),
  validateRequest(createBookingSchema),
  bookingController.create,
);

// GET / — List bookings
app.get(
  '/',
  validateRequest(listBookingsSchema),
  bookingController.list,
);

// GET /:id — Get booking by ID
app.get(
  '/:id',
  validateRequest(bookingIdParamSchema),
  bookingController.getById,
);

// POST /:id/accept — Accept booking (PROVIDER)
app.post(
  '/:id/accept',
  authorize(UserRole.PROVIDER),
  validateRequest(bookingIdParamSchema),
  bookingController.accept,
);

// POST /:id/cancel — Cancel booking
app.post(
  '/:id/cancel',
  validateRequest(cancelBookingSchema),
  bookingController.cancel,
);

// POST /:id/pin/verify — Verify PIN (PROVIDER)
app.post(
  '/:id/pin/verify',
  authorize(UserRole.PROVIDER),
  validateRequest(verifyPinSchema),
  bookingController.verifyPin,
);

// POST /:id/extension/request — Request extension (PROVIDER)
app.post(
  '/:id/extension/request',
  authorize(UserRole.PROVIDER),
  validateRequest(requestExtensionSchema),
  bookingController.requestExtension,
);

// POST /:id/extension/approve — Approve extension (CUSTOMER)
app.post(
  '/:id/extension/approve',
  authorize(UserRole.CUSTOMER),
  validateRequest(bookingIdParamSchema),
  bookingController.approveExtension,
);

// POST /:id/extension/reject — Reject extension (CUSTOMER)
app.post(
  '/:id/extension/reject',
  authorize(UserRole.CUSTOMER),
  validateRequest(bookingIdParamSchema),
  bookingController.rejectExtension,
);

// POST /:id/cash-received — Mark cash received (PROVIDER)
app.post(
  '/:id/cash-received',
  authorize(UserRole.PROVIDER),
  validateRequest(bookingIdParamSchema),
  bookingController.cashReceived,
);

// POST /:id/cash-confirm — Confirm cash (CUSTOMER)
app.post(
  '/:id/cash-confirm',
  authorize(UserRole.CUSTOMER),
  validateRequest(bookingIdParamSchema),
  bookingController.cashConfirm,
);

export default app;
