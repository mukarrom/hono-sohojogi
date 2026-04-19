import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as discoveryService from './discovery.service';

export async function searchProviders(c: Context) {
  const query = c.req.query();
  const result = await discoveryService.searchProviders({
    categoryId: query.categoryId,
    longitude: Number(query.longitude),
    latitude: Number(query.latitude),
    radiusKm: query.radiusKm ? Number(query.radiusKm) : undefined,
    page: query.page ? Number(query.page) : undefined,
    limit: query.limit ? Number(query.limit) : undefined,
  });
  return sendResponse(c, 200, 'Providers retrieved successfully', result.data, result.meta);
}

export async function getProviderDetail(c: Context) {
  const id = c.req.param('id')!;
  const provider = await discoveryService.getProviderDetail(id);
  return sendResponse(c, 200, 'Provider detail retrieved successfully', provider);
}
