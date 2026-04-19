import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import * as discoveryController from './discovery.controller';
import {
  searchProvidersSchema,
  getProviderDetailSchema,
} from './discovery.validation';

const app = new Hono();

// All routes require authentication + CUSTOMER role
app.use('*', authenticate);
app.use('*', authorize(UserRole.CUSTOMER));

// GET /providers — Search providers by location
app.get(
  '/providers',
  validateRequest(searchProvidersSchema),
  discoveryController.searchProviders,
);

// GET /providers/:id — Get provider detail
app.get(
  '/providers/:id',
  validateRequest(getProviderDetailSchema),
  discoveryController.getProviderDetail,
);

export default app;
