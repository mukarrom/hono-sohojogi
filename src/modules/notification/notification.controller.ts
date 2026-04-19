import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as notificationService from './notification.service';

export const notificationController = {
  async list(c: Context) {
    const user = c.get('user');
    const { page, limit } = c.req.query();
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const result = await notificationService.list(user.userId, pageNum, limitNum);
    return sendResponse(c, 200, 'Notifications retrieved', result.data, result.meta);
  },

  async getUnreadCount(c: Context) {
    const user = c.get('user');
    const result = await notificationService.getUnreadCount(user.userId);
    return sendResponse(c, 200, 'Unread count retrieved', result);
  },

  async markAllAsRead(c: Context) {
    const user = c.get('user');
    const result = await notificationService.markAllAsRead(user.userId);
    return sendResponse(c, 200, 'All notifications marked as read', result);
  },

  async markAsRead(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await notificationService.markAsRead(user.userId, id);
    return sendResponse(c, 200, 'Notification marked as read', result);
  },
};
