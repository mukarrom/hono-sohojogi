import { Hono } from 'hono';
import { validateRequest } from '../../shared/middlewares';
import { authController } from './auth.controller';
import {
  requestOtpSchema,
  verifyOtpSchema,
  refreshTokenSchema,
  logoutSchema,
} from './auth.validation';

const app = new Hono();

app.post('/otp/request', validateRequest(requestOtpSchema), authController.requestOtp);
app.post('/otp/verify', validateRequest(verifyOtpSchema), authController.verifyOtp);
app.post('/token/refresh', validateRequest(refreshTokenSchema), authController.refreshToken);
app.post('/logout', validateRequest(logoutSchema), authController.logout);

export default app;
