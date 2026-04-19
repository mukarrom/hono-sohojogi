import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as walletService from './wallet.service';

export const walletController = {
  async getBalance(c: Context) {
    const user = c.get('user');
    const result = await walletService.getBalance(user.userId);
    return sendResponse(c, 200, 'Wallet balance retrieved', result);
  },

  async getLedger(c: Context) {
    const user = c.get('user');
    const { page, limit } = c.req.query();
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const result = await walletService.getLedger(user.userId, pageNum, limitNum);
    return sendResponse(c, 200, 'Wallet ledger retrieved', result.data, result.meta);
  },
};
