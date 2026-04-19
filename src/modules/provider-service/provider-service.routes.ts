import { Hono } from 'hono';
import { authenticate } from '../../shared/middlewares';
import { authorize } from '../../shared/middlewares';
import { validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import {
  createProviderServiceSchema,
  updateProviderServiceSchema,
  providerServiceParamSchema,
  listMyProviderServicesSchema,
  listProviderServicesSchema,
  getProviderServiceSchema,
} from './provider-service.validation';
import * as providerServiceController from './provider-service.controller';

const app = new Hono();

// ── All routes require authentication ──────────────────────
app.use('*', authenticate);

// ── Provider: create a service ─────────────────────────────
app.post(
  '/',
  authorize(UserRole.PROVIDER),
  validateRequest(createProviderServiceSchema),
  providerServiceController.create,
);

// ── Provider: list own services ────────────────────────────
app.get(
  '/mine',
  authorize(UserRole.PROVIDER),
  validateRequest(listMyProviderServicesSchema),
  providerServiceController.listMine,
);

// ── Public / Admin: list all active services ───────────────
app.get(
  '/',
  validateRequest(listProviderServicesSchema),
  providerServiceController.listAll,
);

// ── Public: get single service ─────────────────────────────
app.get(
  '/:serviceId',
  validateRequest(getProviderServiceSchema),
  providerServiceController.getById,
);

// ── Provider: update own service ───────────────────────────
app.patch(
  '/:serviceId',
  authorize(UserRole.PROVIDER),
  validateRequest(updateProviderServiceSchema),
  providerServiceController.update,
);

// ── Provider: soft-delete own service ──────────────────────
app.delete(
  '/:serviceId',
  authorize(UserRole.PROVIDER),
  validateRequest(providerServiceParamSchema),
  providerServiceController.remove,
);

export default app;
