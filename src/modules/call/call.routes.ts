import { Hono } from 'hono';
import { authenticate, validateRequest } from '../../shared/middlewares';
import { callController } from './call.controller';
import {
  initiateCallSchema,
  callIdParamSchema,
  agoraTokenQuerySchema,
} from './call.validation';

const app = new Hono();

app.use('*', authenticate);

app.post('/initiate', validateRequest(initiateCallSchema), callController.initiate);
app.post('/:id/answer', validateRequest(callIdParamSchema), callController.answer);
app.post('/:id/reject', validateRequest(callIdParamSchema), callController.reject);
app.post('/:id/end', validateRequest(callIdParamSchema), callController.end);
app.get('/history', callController.getHistory);
app.get('/token', validateRequest(agoraTokenQuerySchema), callController.getToken);

export default app;
