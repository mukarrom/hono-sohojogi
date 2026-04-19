import Redis from 'ioredis';
import { logger } from '../shared/utils/logger';

// Redis is currently disabled.
let redis: Redis | null = null;

export function getRedis(): Redis | null {
  return null;
}

export async function connectRedis(): Promise<void> {
  // Try to keep it disabled completely.
  logger.info('Redis connection is disabled.');
  return;
}

export async function disconnectRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    logger.info('Redis disconnected');
  }
}

export async function connectRedis(): Promise<void> {
  try {
    redis = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy(times) {
        if (times >= 3) {
          logger.warn('Redis reconnection disabled after 3 attempts');
          return null; // Stop retrying completely
        }
        return Math.min(times * 500, 5000);
      },
    });

    redis.on('error', (err) => {
      logger.error('Redis connection error:', err);
    });

    redis.on('connect', () => {
      logger.info('Redis connected');
    });

    await redis.connect();
  } catch (error) {
    logger.warn('Redis connection failed — caching disabled:', error);
    redis = null;
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    logger.info('Redis disconnected');
  }
}
