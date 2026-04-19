import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as providerServiceService from './provider-service.service';

export async function create(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const service = await providerServiceService.create(userId, body);
  return sendResponse(c, 201, 'Provider service created', service);
}

export async function listMine(c: Context) {
  const { userId } = c.get('user');
  const query = {
    page: Number(c.req.query('page') || '1'),
    limit: Number(c.req.query('limit') || '20'),
    categoryId: c.req.query('categoryId') || undefined,
  };
  const result = await providerServiceService.listMine(userId, query);
  return sendResponse(c, 200, 'Provider services retrieved', result.services, result.meta);
}

export async function listAll(c: Context) {
  const query = {
    page: Number(c.req.query('page') || '1'),
    limit: Number(c.req.query('limit') || '20'),
    providerId: c.req.query('providerId') || undefined,
    categoryId: c.req.query('categoryId') || undefined,
  };
  const result = await providerServiceService.listAll(query);
  return sendResponse(c, 200, 'Provider services retrieved', result.services, result.meta);
}

export async function getById(c: Context) {
  const serviceId = c.req.param('serviceId')!;
  const service = await providerServiceService.getById(serviceId);
  return sendResponse(c, 200, 'Provider service retrieved', service);
}

export async function update(c: Context) {
  const { userId } = c.get('user');
  const serviceId = c.req.param('serviceId')!;
  const body = await c.req.json();
  const updated = await providerServiceService.update(userId, serviceId, body);
  return sendResponse(c, 200, 'Provider service updated', updated);
}

export async function remove(c: Context) {
  const { userId } = c.get('user');
  const serviceId = c.req.param('serviceId')!;
  const deleted = await providerServiceService.softDelete(userId, serviceId);
  return sendResponse(c, 200, 'Provider service deleted', deleted);
}
