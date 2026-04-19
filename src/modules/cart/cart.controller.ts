import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as cartService from './cart.service';

export async function addItem(c: Context) {
  const user = c.get('user');
  const body = await c.req.json();
  const item = await cartService.addItem(user.userId, body);
  return sendResponse(c, 201, 'Item added to cart', item);
}

export async function listItems(c: Context) {
  const user = c.get('user');
  const items = await cartService.listItems(user.userId);
  return sendResponse(c, 200, 'Cart items retrieved successfully', items);
}

export async function updateItem(c: Context) {
  const user = c.get('user');
  const itemId = c.req.param('itemId')!;
  const body = await c.req.json();
  const item = await cartService.updateItem(user.userId, itemId, body.quantity);
  return sendResponse(c, 200, 'Cart item updated successfully', item);
}

export async function removeItem(c: Context) {
  const user = c.get('user');
  const itemId = c.req.param('itemId')!;
  await cartService.removeItem(user.userId, itemId);
  return sendResponse(c, 200, 'Cart item removed successfully');
}

export async function clearCart(c: Context) {
  const user = c.get('user');
  await cartService.clearCart(user.userId);
  return sendResponse(c, 200, 'Cart cleared successfully');
}
