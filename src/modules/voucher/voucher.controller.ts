import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as voucherService from './voucher.service';

export const voucherController = {
  async list(c: Context) {
    const user = c.get('user');
    const result = await voucherService.list(user.userId);
    return sendResponse(c, 200, 'Vouchers retrieved', result);
  },

  async apply(c: Context) {
    const user = c.get('user');
    const { code } = await c.req.json();
    const result = await voucherService.apply(user.userId, code);
    return sendResponse(c, 200, 'Voucher applied successfully', result);
  },
};
