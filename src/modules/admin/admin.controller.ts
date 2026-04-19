import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as adminService from './admin.service';

export const adminController = {
  async listProviders(c: Context) {
    const { page, limit, status } = c.req.query();
    const result = await adminService.listProviders({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      status: status || undefined,
    });
    return sendResponse(c, 200, 'Providers retrieved', result.data, result.meta);
  },

  async getProviderDetail(c: Context) {
    const { id } = c.req.param();
    const result = await adminService.getProviderDetail(id);
    return sendResponse(c, 200, 'Provider detail retrieved', result);
  },

  async approveProvider(c: Context) {
    const { id } = c.req.param();
    const body = await c.req.json();
    const result = await adminService.approveProvider(id, body.adminNotes);
    return sendResponse(c, 200, 'Provider approved', result);
  },

  async rejectProvider(c: Context) {
    const { id } = c.req.param();
    const body = await c.req.json();
    const result = await adminService.rejectProvider(id, body.adminNotes);
    return sendResponse(c, 200, 'Provider rejected', result);
  },

  async listAllBookings(c: Context) {
    const { page, limit, status } = c.req.query();
    const result = await adminService.listAllBookings({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      status: status || undefined,
    });
    return sendResponse(c, 200, 'Bookings retrieved', result.data, result.meta);
  },

  async getDashboardStats(c: Context) {
    const result = await adminService.getDashboardStats();
    return sendResponse(c, 200, 'Dashboard stats retrieved', result);
  },

  async issueVoucher(c: Context) {
    const body = await c.req.json();
    const result = await adminService.issueVoucher(body);
    return sendResponse(c, 201, 'Voucher issued', result);
  },
};
