import { serve } from '@hono/node-server';
import app from './src/app';
import config from './src/config';
import { testConnection, disconnectDB } from './src/config/db';
import { connectRedis, disconnectRedis } from './src/config/redis';
import { logger } from './src/shared/utils';

async function bootstrap() {
  try {
    // 1. Connect to PostgreSQL via Drizzle
    await testConnection();

    // 2. Connect to Redis (Commented out for now)
    // await connectRedis();

    // 3. Start Hono Server
    const port = config.port;
    const server = serve({
      fetch: app.fetch,
      port,
    });

    logger.info(`Server running on port ${port} [${config.nodeEnv}]`);

    // 4. Graceful Shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} received — starting graceful shutdown...`);
      server.close();
      await disconnectDB();
      // await disconnectRedis();
      process.exit(0);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Rejection:', reason);
    });
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      gracefulShutdown('uncaughtException');
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
