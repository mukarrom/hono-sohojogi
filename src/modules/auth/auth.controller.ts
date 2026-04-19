import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as authService from './auth.service';

export const authController = {
  async requestOtp(c: Context) {
    const { mobile, role } = await c.req.json();
    const result = await authService.requestOtp(mobile, role);
    return sendResponse(c, 200, 'OTP sent successfully', result);
  },

  async verifyOtp(c: Context) {
    const { mobile, otp, role } = await c.req.json();
    const result = await authService.verifyOtp(mobile, otp, role);
    return sendResponse(c, 200, 'OTP verified successfully', result);
  },

  async refreshToken(c: Context) {
    const { refreshToken } = await c.req.json();
    const result = await authService.refreshToken(refreshToken);
    return sendResponse(c, 200, 'Token refreshed successfully', result);
  },

  async logout(c: Context) {
    const { refreshToken } = await c.req.json();
    await authService.logout(refreshToken);
    return sendResponse(c, 200, 'Logged out successfully');
  },
};
