import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import * as cartController from './cart.controller';
import {
  addToCartSchema,
  updateCartItemSchema,
  removeCartItemSchema,
} from './cart.validation';

const app = new Hono();

// All routes require authentication + CUSTOMER role
app.use('*', authenticate);
app.use('*', authorize(UserRole.CUSTOMER));

// POST /items — Add item to cart
app.post(
  '/items',
  validateRequest(addToCartSchema),
  cartController.addItem,
);

// GET / — List cart items
app.get('/', cartController.listItems);

// PATCH /items/:itemId — Update cart item quantity
app.patch(
  '/items/:itemId',
  validateRequest(updateCartItemSchema),
  cartController.updateItem,
);

// DELETE /items/:itemId — Remove item from cart
app.delete(
  '/items/:itemId',
  validateRequest(removeCartItemSchema),
  cartController.removeItem,
);

// DELETE / — Clear entire cart
app.delete('/', cartController.clearCart);

export default app;
