import { Hono } from 'hono';
import { authenticate, validateRequest } from '../../shared/middlewares';
import * as addressController from './address.controller';
import {
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
} from './address.validation';

const app = new Hono();

/**
 * Address routes — all require authentication.
 * Any authenticated user (Customer or Provider) may manage their own addresses.
 */

// POST / — create a new address
app.post('/', authenticate, validateRequest(createAddressSchema), addressController.create);

// GET / — list all addresses for the authenticated user
app.get('/', authenticate, addressController.getAll);

// GET /:id — get a specific address
app.get(
  '/:id',
  authenticate,
  validateRequest(addressIdParamSchema),
  addressController.getById,
);

// PUT /:id — update a specific address
app.put(
  '/:id',
  authenticate,
  validateRequest(updateAddressSchema),
  addressController.update,
);

// DELETE /:id — delete a specific address
app.delete(
  '/:id',
  authenticate,
  validateRequest(addressIdParamSchema),
  addressController.remove,
);

export default app;
