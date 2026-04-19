import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { voucherController } from './voucher.controller';
import { applyVoucherSchema } from './voucher.validation';
import { UserRole } from '../../shared/enums';

const app = new Hono();

app.use('*', authenticate);

app.get('/', voucherController.list);
app.post(
  '/apply',
  authorize(UserRole.CUSTOMER),
  validateRequest(applyVoucherSchema),
  voucherController.apply,
);

export default app;
