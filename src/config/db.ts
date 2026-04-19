import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import config from './index';
import { logger } from '../shared/utils/logger';
import * as schema from '../db/schema';

const queryClient = postgres(config.databaseUrl, {
  max: 20,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
});

export const db = drizzle(queryClient, { schema });

export async function testConnection(): Promise<void> {
  try {
    await queryClient`SELECT 1`;
    logger.info('PostgreSQL connected successfully');
  } catch (error) {
    logger.error('PostgreSQL connection failed:', error);
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  await queryClient.end();
  logger.info('PostgreSQL disconnected');
}
