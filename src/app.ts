import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { logger as honoLogger } from 'hono/logger';
import { requestId } from 'hono/request-id';

import config from './config';
import routes from './routes';
import { globalErrorHandler } from './shared/middlewares';
import { logger } from './shared/utils';

const app = new Hono();

// ── Middlewares ─────────────────────────────────────────
app.use('*', secureHeaders());
app.use(
  '*',
  cors({
    origin: config.corsOrigins.length > 0 ? config.corsOrigins : '*',
    credentials: true,
  }),
);
app.use('*', requestId());
app.use('*', honoLogger((str: string) => logger.info(str)));

// ── Health Check ────────────────────────────────────────
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// ── Routes ──────────────────────────────────────────────
app.route('/api/v1', routes);

// ── Error Handling ──────────────────────────────────────
app.notFound((c) => {
  return c.json(
    {
      success: false,
      message: 'Not Found',
      statusCode: 404,
      errorCode: 'NOT_FOUND',
    },
    404,
  );
});

app.onError(globalErrorHandler);

export default app;
