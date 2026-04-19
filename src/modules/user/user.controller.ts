import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import * as userService from './user.service';

export const userController = {
  async getProfile(c: Context) {
    const { userId } = c.get('user');
    const user = await userService.getProfile(userId);
    return sendResponse(c, 200, 'Profile retrieved successfully', user);
  },

  async updateProfile(c: Context) {
    const { userId } = c.get('user');
    const body = await c.req.json();
    const user = await userService.updateProfile(userId, body);
    return sendResponse(c, 200, 'Profile updated successfully', user);
  },

  async updateAvatar(c: Context) {
    const { userId } = c.get('user');

    const formData = await c.req.formData();
    const file = formData.get('avatar');

    if (!file || !(file instanceof File)) {
      throw new AppError(
        'Avatar file is required',
        ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const avatarUrl = await userService.updateAvatar(userId, buffer);
    return sendResponse(c, 200, 'Avatar updated successfully', { avatarUrl });
  },

  async getAllUsers(c: Context) {
    const query = {
      search: c.req.query('search'),
      role: c.req.query('role') as any,
      page: c.req.query('page') ? Number(c.req.query('page')) : undefined,
      limit: c.req.query('limit') ? Number(c.req.query('limit')) : undefined,
    };

    const result = await userService.getAllUsers(query);
    return sendResponse(c, 200, 'Users retrieved successfully', result.users, result.meta);
  },

  async getUserById(c: Context) {
    const { userId } = c.req.param();
    const user = await userService.getUserById(userId);
    return sendResponse(c, 200, 'User retrieved successfully', user);
  },

  async blockUser(c: Context) {
    const { userId } = c.req.param();
    const user = await userService.blockUser(userId);
    return sendResponse(c, 200, 'User blocked successfully', user);
  },

  async unblockUser(c: Context) {
    const { userId } = c.req.param();
    const user = await userService.unblockUser(userId);
    return sendResponse(c, 200, 'User unblocked successfully', user);
  },

  async assignRole(c: Context) {
    const { userId } = c.req.param();
    const { role } = await c.req.json();
    const user = await userService.assignRole(userId, role);
    return sendResponse(c, 200, 'Role assigned successfully', user);
  },
};
