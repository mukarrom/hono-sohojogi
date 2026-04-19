import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { paymentController } from './payment.controller';
import { initiatePaymentSchema, paymentIdParamSchema } from './payment.validation';
import { UserRole } from '../../shared/enums';

const app = new Hono();

// Authenticated routes
app.post(
  '/initiate',
  authenticate,
  authorize(UserRole.CUSTOMER),
  validateRequest(initiatePaymentSchema),
  paymentController.initiate,
);

// Public IPN callbacks
app.post('/ipn/sslcommerz', paymentController.sslcommerzCallback);
app.post('/ipn/bkash', paymentController.bkashCallback);

// Authenticated status check
app.get(
  '/:id/status',
  authenticate,
  authorize(UserRole.CUSTOMER),
  validateRequest(paymentIdParamSchema),
  paymentController.getStatus,
);

export default app;
