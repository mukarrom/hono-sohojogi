import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as customerService from './customer.service';

/** GET /profile — retrieve authenticated customer's profile */
export async function getProfile(c: Context) {
  const { userId } = c.get('user');
  const customer = await customerService.getProfile(userId);
  return sendResponse(c, 200, 'Customer profile retrieved', customer);
}

/** PATCH /profile — update profile fields; avatar via multipart/form-data */
export async function updateProfile(c: Context) {
  const { userId } = c.get('user');

  const formData = await c.req.parseBody({ all: true });

  const data: Record<string, unknown> = {};
  if (formData['email'] !== undefined) data.email = formData['email'];
  if (formData['pushNotificationEnabled'] !== undefined) {
    data.pushNotificationEnabled = formData['pushNotificationEnabled'];
  }

  let avatarBuffer: Buffer | undefined;
  const avatarFile = formData['avatar'];
  if (avatarFile && avatarFile instanceof File) {
    const arrayBuffer = await avatarFile.arrayBuffer();
    avatarBuffer = Buffer.from(arrayBuffer);
  }

  const customer = await customerService.updateProfile(
    userId,
    data as { email?: string; pushNotificationEnabled?: boolean | string },
    avatarBuffer,
  );

  return sendResponse(c, 200, 'Customer profile updated', customer);
}

/** GET /all — list all customers (admin) */
export async function getAllCustomers(c: Context) {
  const query = c.req.query();
  const { customers, meta } = await customerService.getAllCustomers(query);
  return sendResponse(c, 200, 'Customers retrieved', customers, meta);
}

/** GET /:id — get one customer by ID (admin) */
export async function getCustomerById(c: Context) {
  const { id } = c.req.param();
  const customer = await customerService.getCustomerById(id);
  return sendResponse(c, 200, 'Customer retrieved', customer);
}

/** PATCH /:id/change-status — activate or deactivate a customer (admin) */
export async function changeStatus(c: Context) {
  const { id } = c.req.param();
  const body = await c.req.json();
  const user = await customerService.changeStatus(id, body.isActive as boolean);
  return sendResponse(
    c,
    200,
    `Customer ${body.isActive ? 'activated' : 'deactivated'} successfully`,
    user,
  );
}
