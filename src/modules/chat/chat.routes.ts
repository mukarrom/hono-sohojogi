import { Hono } from 'hono';
import { authenticate, validateRequest } from '../../shared/middlewares';
import { chatController } from './chat.controller';
import {
  createConversationSchema,
  conversationIdParamSchema,
  sendMessageSchema,
} from './chat.validation';

const app = new Hono();

app.use('*', authenticate);

app.get('/conversations', chatController.listConversations);
app.post(
  '/conversations',
  validateRequest(createConversationSchema),
  chatController.createConversation,
);

app.get(
  '/conversations/:id/messages',
  validateRequest(conversationIdParamSchema),
  chatController.getMessages,
);
app.post(
  '/conversations/:id/messages',
  validateRequest(sendMessageSchema),
  chatController.sendMessage,
);

app.patch(
  '/conversations/:id/read',
  validateRequest(conversationIdParamSchema),
  chatController.markAsRead,
);

app.get('/unread-count', chatController.getUnreadCount);

export default app;
