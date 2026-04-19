import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as chatService from './chat.service';

export const chatController = {
  async listConversations(c: Context) {
    const user = c.get('user');
    const result = await chatService.listConversations(user.userId);
    return sendResponse(c, 200, 'Conversations retrieved', result);
  },

  async createConversation(c: Context) {
    const user = c.get('user');
    const { participantId } = await c.req.json();
    const result = await chatService.createConversation(user.userId, participantId);
    return sendResponse(c, 201, 'Conversation created', result);
  },

  async getMessages(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const { page, limit } = c.req.query();
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 50;
    const result = await chatService.getMessages(user.userId, id, pageNum, limitNum);
    return sendResponse(c, 200, 'Messages retrieved', result.data, result.meta);
  },

  async sendMessage(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const { content, type } = await c.req.json();
    const result = await chatService.sendMessage(user.userId, id, content, type);
    return sendResponse(c, 201, 'Message sent', result);
  },

  async markAsRead(c: Context) {
    const user = c.get('user');
    const { id } = c.req.param();
    const result = await chatService.markAsRead(user.userId, id);
    return sendResponse(c, 200, 'Conversation marked as read', result);
  },

  async getUnreadCount(c: Context) {
    const user = c.get('user');
    const result = await chatService.getUnreadCount(user.userId);
    return sendResponse(c, 200, 'Unread count retrieved', result);
  },
};
