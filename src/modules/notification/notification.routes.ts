import { Hono } from 'hono';
import { authenticate, validateRequest } from '../../shared/middlewares';
import { notificationController } from './notification.controller';
import { notificationIdParamSchema } from './notification.validation';

const app = new Hono();

app.use('*', authenticate);

app.get('/', notificationController.list);
app.get('/unread-count', notificationController.getUnreadCount);
app.patch('/read-all', notificationController.markAllAsRead);
app.patch(
  '/:id/read',
  validateRequest(notificationIdParamSchema),
  notificationController.markAsRead,
);

export default app;
