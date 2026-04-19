import { Hono } from 'hono';
import { UserRole } from '../../shared/enums';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import * as categoryController from './category.controller';
import {
  createCategorySchema,
  updateCategorySchema,
  categoryParamSchema,
  requestCategorySchema,
  reviewRequestSchema,
} from './category.validation';

const app = new Hono();

const ADMIN_ROLES = [UserRole.ADMIN, UserRole.SUPER_ADMIN] as const;
const REQUESTER_ROLES = [UserRole.CUSTOMER, UserRole.PROVIDER] as const;

// ── Admin: request management ────────────────────────────────────────────────
// Must be declared BEFORE /:categoryId routes to avoid route shadowing.

// GET /requests — list all category requests (admin)
app.get(
  '/requests',
  authenticate,
  authorize(...ADMIN_ROLES),
  categoryController.listRequests,
);

// PATCH /requests/:requestId/review — approve / reject
app.patch(
  '/requests/:requestId/review',
  authenticate,
  authorize(...ADMIN_ROLES),
  categoryController.reviewRequest,
);

// ── Customer / Provider: submit a request ────────────────────────────────────
app.post(
  '/requests',
  authenticate,
  authorize(...REQUESTER_ROLES),
  validateRequest(requestCategorySchema),
  categoryController.requestCategory,
);

// ── Public routes (no auth) ──────────────────────────────────────────────────
app.get('/', categoryController.list);

app.get(
  '/:categoryId',
  validateRequest(categoryParamSchema),
  categoryController.getById,
);

// ── Admin: category CRUD ─────────────────────────────────────────────────────

// POST / — create (multipart/form-data; icon optional)
app.post(
  '/',
  authenticate,
  authorize(...ADMIN_ROLES),
  categoryController.create,
);

// PATCH /:categoryId — update (multipart/form-data; icon optional)
app.patch(
  '/:categoryId',
  authenticate,
  authorize(...ADMIN_ROLES),
  categoryController.update,
);

// DELETE /:categoryId — soft delete (blocked if templates exist)
app.delete(
  '/:categoryId',
  authenticate,
  authorize(...ADMIN_ROLES),
  validateRequest(categoryParamSchema),
  categoryController.softDelete,
);

export default app;
