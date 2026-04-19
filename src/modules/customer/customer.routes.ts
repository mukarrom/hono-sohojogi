import { Hono } from 'hono';
import { UserRole } from '../../shared/enums';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import * as customerController from './customer.controller';
import {
  updateCustomerProfileSchema,
  customerIdParamSchema,
  changeCustomerStatusSchema,
} from './customer.validation';

const app = new Hono();

const ADMIN_ROLES = [UserRole.ADMIN, UserRole.SUPER_ADMIN] as const;

// ── Customer-owned ──────────────────────────────────────────────────────────

// GET /profile — retrieve authenticated customer's profile
app.get('/profile', authenticate, authorize(UserRole.CUSTOMER), customerController.getProfile);

// PATCH /profile — update profile fields; avatar via multipart/form-data
app.patch(
  '/profile',
  authenticate,
  authorize(UserRole.CUSTOMER),
  customerController.updateProfile,
);

// ── Admin-only ──────────────────────────────────────────────────────────────

// GET /all — list all customers
app.get('/all', authenticate, authorize(...ADMIN_ROLES), customerController.getAllCustomers);

// GET /:id — get one customer by ID
app.get(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  validateRequest(customerIdParamSchema),
  customerController.getCustomerById,
);

// PATCH /:id/change-status — activate or deactivate a customer
app.patch(
  '/:id/change-status',
  authenticate,
  authorize(...ADMIN_ROLES),
  validateRequest(changeCustomerStatusSchema),
  customerController.changeStatus,
);

export default app;
