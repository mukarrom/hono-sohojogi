import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import * as favoriteController from './favorite.controller';
import {
  addFavoriteSchema,
  removeFavoriteSchema,
  checkFavoriteSchema,
} from './favorite.validation';

const app = new Hono();

// All routes require authentication + CUSTOMER role
app.use('*', authenticate);
app.use('*', authorize(UserRole.CUSTOMER));

// POST / — Add a favorite
app.post(
  '/',
  validateRequest(addFavoriteSchema),
  favoriteController.addFavorite,
);

// GET / — List all favorites
app.get('/', favoriteController.listFavorites);

// GET /check/:providerId — Check if provider is favorited
app.get(
  '/check/:providerId',
  validateRequest(checkFavoriteSchema),
  favoriteController.checkFavorite,
);

// DELETE /:providerId — Remove a favorite
app.delete(
  '/:providerId',
  validateRequest(removeFavoriteSchema),
  favoriteController.removeFavorite,
);

export default app;
