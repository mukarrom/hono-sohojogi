import { eq } from 'drizzle-orm';
import { db } from '../../config/db';
import { platformSettings } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';

export async function getAll() {
  const settings = await db
    .select()
    .from(platformSettings)
    .orderBy(platformSettings.key);

  return settings;
}

export async function getByKey(key: string) {
  const [setting] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.key, key))
    .limit(1);

  if (!setting) {
    throw new AppError(
      `Setting '${key}' not found`,
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return setting;
}

export async function updateByKey(key: string, value: number) {
  // Try to update existing setting
  const [existing] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.key, key))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(platformSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(platformSettings.key, key))
      .returning();

    logger.info(`Platform setting updated: ${key} = ${value}`);

    return updated;
  }

  // Insert new setting if it doesn't exist (upsert)
  const [created] = await db
    .insert(platformSettings)
    .values({
      key,
      value,
      description: '',
    })
    .returning();

  logger.info(`Platform setting created: ${key} = ${value}`);

  return created;
}
