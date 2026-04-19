import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { platformSettingsController } from './platform-settings.controller';
import {
  updateSettingSchema,
  getSettingByKeySchema,
} from './platform-settings.validation';
import { UserRole } from '../../shared/enums';

const app = new Hono();

app.use('*', authenticate);
app.use('*', authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN));

app.get('/', platformSettingsController.getAll);
app.get(
  '/:key',
  validateRequest(getSettingByKeySchema),
  platformSettingsController.getByKey,
);
app.patch(
  '/:key',
  validateRequest(updateSettingSchema),
  platformSettingsController.updateByKey,
);

export default app;
