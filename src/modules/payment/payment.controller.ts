import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as paymentService from './payment.service';

export const paymentController = {
  async initiate(c: Context) {
    const user = c.get('user');
    const body = await c.req.json();
    const result = await paymentService.initiate(user.userId, body);
    return sendResponse(c, 201, 'Payment initiated successfully', result);
  },

  async sslcommerzCallback(c: Context) {
    const body = await c.req.json();
    const result = await paymentService.sslcommerzCallback(body);
    return sendResponse(c, 200, 'IPN received', result);
  },

  async bkashCallback(c: Context) {
    const body = await c.req.json();
    const result = await paymentService.bkashCallback(body);
    return sendResponse(c, 200, 'IPN received', result);
  },

  async getStatus(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await paymentService.getStatus(user.userId, id);
    return sendResponse(c, 200, 'Payment status retrieved', result);
  },
};
