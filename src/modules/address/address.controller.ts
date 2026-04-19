import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as addressService from './address.service';

/** POST / — create a new address */
export async function create(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const address = await addressService.create(userId, body);
  return sendResponse(c, 201, 'Address created', address);
}

/** GET / — list all addresses for the authenticated user */
export async function getAll(c: Context) {
  const { userId } = c.get('user');
  const addressList = await addressService.getAll(userId);
  return sendResponse(c, 200, 'Addresses retrieved', addressList);
}

/** GET /:id — get a specific address */
export async function getById(c: Context) {
  const { userId } = c.get('user');
  const { id } = c.req.param();
  const address = await addressService.getById(userId, id);
  return sendResponse(c, 200, 'Address retrieved', address);
}

/** PUT /:id — update a specific address */
export async function update(c: Context) {
  const { userId } = c.get('user');
  const { id } = c.req.param();
  const body = await c.req.json();
  const address = await addressService.update(userId, id, body);
  return sendResponse(c, 200, 'Address updated', address);
}

/** DELETE /:id — delete a specific address */
export async function remove(c: Context) {
  const { userId } = c.get('user');
  const { id } = c.req.param();
  await addressService.remove(userId, id);
  return sendResponse(c, 200, 'Address deleted', null);
}
