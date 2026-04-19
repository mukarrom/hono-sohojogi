import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as callService from './call.service';

export const callController = {
  async initiate(c: Context) {
    const user = c.get('user');
    const body = await c.req.json();
    const result = await callService.initiate(user.userId, body);
    return sendResponse(c, 201, 'Call initiated', result);
  },

  async answer(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await callService.answer(user.userId, id);
    return sendResponse(c, 200, 'Call answered', result);
  },

  async reject(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await callService.reject(user.userId, id);
    return sendResponse(c, 200, 'Call rejected', result);
  },

  async end(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await callService.end(user.userId, id);
    return sendResponse(c, 200, 'Call ended', result);
  },

  async getHistory(c: Context) {
    const user = c.get('user');
    const { page, limit } = c.req.query();
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const result = await callService.getHistory(user.userId, pageNum, limitNum);
    return sendResponse(c, 200, 'Call history retrieved', result.data, result.meta);
  },

  async getToken(c: Context) {
    const user = c.get('user');
    const { channelName } = c.req.query();
    const result = await callService.getToken(user.userId, channelName);
    return sendResponse(c, 200, 'Agora token generated', result);
  },
};
