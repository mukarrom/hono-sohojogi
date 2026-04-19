import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { adminController } from './admin.controller';
import {
  providerIdParamSchema,
  providerApprovalSchema,
  issueVoucherSchema,
} from './admin.validation';
import { UserRole } from '../../shared/enums';

const app = new Hono();

app.use('*', authenticate);
app.use('*', authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN));

app.get('/providers', adminController.listProviders);
app.get(
  '/providers/:id/detail',
  validateRequest(providerIdParamSchema),
  adminController.getProviderDetail,
);
app.post(
  '/providers/:id/approve',
  validateRequest(providerApprovalSchema),
  adminController.approveProvider,
);
app.post(
  '/providers/:id/reject',
  validateRequest(providerApprovalSchema),
  adminController.rejectProvider,
);
app.get('/bookings', adminController.listAllBookings);
app.get('/dashboard/stats', adminController.getDashboardStats);
app.post(
  '/vouchers/issue',
  validateRequest(issueVoucherSchema),
  adminController.issueVoucher,
);

export default app;
