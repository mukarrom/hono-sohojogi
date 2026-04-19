import { Hono } from 'hono';
import { UserRole } from '../../shared/enums';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import * as serviceTemplateController from './service-template.controller';
import {
  createServiceTemplateSchema,
  updateServiceTemplateSchema,
  serviceTemplateParamSchema,
  listServiceTemplatesSchema,
  requestServiceTemplateSchema,
  listServiceTemplateRequestsSchema,
  reviewServiceTemplateRequestSchema,
} from './service-template.validation';

const app = new Hono();

const ADMIN_ROLES = [UserRole.ADMIN, UserRole.SUPER_ADMIN] as const;
const REQUESTER_ROLES = [UserRole.CUSTOMER, UserRole.PROVIDER] as const;

// ── Admin routes ────────────────────────────────────────────────────────────
// Must be declared BEFORE /:templateId routes to avoid route shadowing.

/** GET /all — Admin list (includes inactive) */
app.get(
  '/all',
  authenticate,
  authorize(...ADMIN_ROLES),
  serviceTemplateController.listAll,
);

/** GET /requests — Admin list template requests */
app.get(
  '/requests',
  authenticate,
  authorize(...ADMIN_ROLES),
  validateRequest(listServiceTemplateRequestsSchema),
  serviceTemplateController.listRequests,
);

/** PATCH /requests/:requestId/review — Approve/reject template request (admin) */
app.patch(
  '/requests/:requestId/review',
  authenticate,
  authorize(...ADMIN_ROLES),
  serviceTemplateController.reviewRequest,
);

// ── Customer / Provider request route ───────────────────────────────────────

/** POST /requests — Submit template request */
app.post(
  '/requests',
  authenticate,
  authorize(...REQUESTER_ROLES),
  serviceTemplateController.requestTemplate,
);

// ── Admin CRUD ──────────────────────────────────────────────────────────────

/** POST / — Create (admin, multipart with optional image) */
app.post(
  '/',
  authenticate,
  authorize(...ADMIN_ROLES),
  serviceTemplateController.create,
);

/** PATCH /:templateId — Update (admin, multipart with optional image) */
app.patch(
  '/:templateId',
  authenticate,
  authorize(...ADMIN_ROLES),
  serviceTemplateController.update,
);

/** DELETE /:templateId — Soft delete (admin) */
app.delete(
  '/:templateId',
  authenticate,
  authorize(...ADMIN_ROLES),
  validateRequest(serviceTemplateParamSchema),
  serviceTemplateController.softDelete,
);

// ── Authenticated routes (public-ish, requires login) ───────────────────────

/** GET /?categoryId=xxx — List by category */
app.get(
  '/',
  authenticate,
  authorize(...REQUESTER_ROLES, ...ADMIN_ROLES),
  validateRequest(listServiceTemplatesSchema),
  serviceTemplateController.listByCategory,
);

/** GET /:templateId — Get single template */
app.get(
  '/:templateId',
  authenticate,
  authorize(...REQUESTER_ROLES, ...ADMIN_ROLES),
  validateRequest(serviceTemplateParamSchema),
  serviceTemplateController.getById,
);

export default app;
