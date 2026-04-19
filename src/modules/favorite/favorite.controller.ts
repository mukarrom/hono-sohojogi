import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as favoriteService from './favorite.service';

export async function addFavorite(c: Context) {
  const user = c.get('user');
  const body = await c.req.json();
  const favorite = await favoriteService.addFavorite(user.userId, body.providerId);
  return sendResponse(c, 201, 'Provider added to favorites', favorite);
}

export async function listFavorites(c: Context) {
  const user = c.get('user');
  const items = await favoriteService.listFavorites(user.userId);
  return sendResponse(c, 200, 'Favorites retrieved successfully', items);
}

export async function checkFavorite(c: Context) {
  const user = c.get('user');
  const providerId = c.req.param('providerId')!;
  const isFavorite = await favoriteService.checkFavorite(user.userId, providerId);
  return sendResponse(c, 200, 'Favorite status retrieved', { isFavorite });
}

export async function removeFavorite(c: Context) {
  const user = c.get('user');
  const providerId = c.req.param('providerId')!;
  await favoriteService.removeFavorite(user.userId, providerId);
  return sendResponse(c, 200, 'Provider removed from favorites');
}
