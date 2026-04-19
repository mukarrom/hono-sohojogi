import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as platformSettingsService from './platform-settings.service';

export const platformSettingsController = {
  async getAll(c: Context) {
    const result = await platformSettingsService.getAll();
    return sendResponse(c, 200, 'Platform settings retrieved', result);
  },

  async getByKey(c: Context) {
    const { key } = c.req.param();
    const result = await platformSettingsService.getByKey(key);
    return sendResponse(c, 200, 'Platform setting retrieved', result);
  },

  async updateByKey(c: Context) {
    const { key } = c.req.param();
    const { value } = await c.req.json();
    const result = await platformSettingsService.updateByKey(key, value);
    return sendResponse(c, 200, 'Platform setting updated', result);
  },
};
