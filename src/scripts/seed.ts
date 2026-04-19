import { db, disconnectDB } from '../config/db';
import { users, platformSettings, counters, PLATFORM_SETTINGS_KEYS } from '../db/schema';
import { eq } from 'drizzle-orm';
import config from '../config';
import { logger } from '../shared/utils';

async function seedPlatformSettings() {
  const initialSettings = [
    { key: PLATFORM_SETTINGS_KEYS.ADVANCE_PAYMENT_PERCENT, value: 25, description: 'Percentage of total invoice taken as advance' },
    { key: PLATFORM_SETTINGS_KEYS.PLATFORM_FEE_PERCENT, value: 10, description: 'Platform fee percentage charged on base service value' },
    { key: PLATFORM_SETTINGS_KEYS.VAT_PERCENT, value: 15, description: 'VAT percentage applied to the platform fee' },
    { key: PLATFORM_SETTINGS_KEYS.HOURS_PER_DAY, value: 8, description: 'Standard hours considered for a PER_DAY wages type' },
    { key: PLATFORM_SETTINGS_KEYS.DEVICE_MAX_PER_PROVIDER, value: 5, description: 'Max devices allowed per provider account' },
    { key: PLATFORM_SETTINGS_KEYS.DEVICE_WARNING_THRESHOLD, value: 3, description: 'Device count threshold to flag EXCESSIVE_DEVICES' },
    { key: PLATFORM_SETTINGS_KEYS.DEVICE_MIN_ANDROID_VERSION, value: 10, description: 'Minimum supported Android major version' },
    { key: PLATFORM_SETTINGS_KEYS.DEVICE_MIN_IOS_VERSION, value: 14, description: 'Minimum supported iOS major version' },
    { key: PLATFORM_SETTINGS_KEYS.DEVICE_MIN_APP_VERSION, value: 100, description: 'Minimum supported App version (major * 100 + minor)' },
  ];

  logger.info('Seeding platform settings...');

  for (const setting of initialSettings) {
    const existing = await db.query.platformSettings.findFirst({
      where: eq(platformSettings.key, setting.key),
    });

    if (!existing) {
      await db.insert(platformSettings).values(setting);
      logger.info(`Inserted setting: ${setting.key} = ${setting.value}`);
    }
  }
}

async function seedSuperAdmin() {
  const mobile = config.superAdminMobile;
  if (!mobile) {
    logger.warn('SUPER_ADMIN_MOBILE not set in env. Skipping super admin seed.');
    return;
  }

  logger.info('Seeding super admin...');

  const existing = await db.query.users.findFirst({
    where: eq(users.mobile, mobile),
  });

  if (!existing) {
    await db.insert(users).values({
      mobile,
      role: 'SUPER_ADMIN',
      fullName: 'System Super Admin',
      isActive: true,
    });
    logger.info(`Created super admin with mobile: ${mobile}`);
  } else if (existing.role !== 'SUPER_ADMIN') {
    await db.update(users)
      .set({ role: 'SUPER_ADMIN' })
      .where(eq(users.mobile, mobile));
    logger.info(`Updated existing user ${mobile} to SUPER_ADMIN`);
  }
}

async function seedCounters() {
  logger.info('Seeding counters...');

  const existing = await db.query.counters.findFirst({
    where: eq(counters.id, 'sohojogiId'),
  });

  if (!existing) {
    await db.insert(counters).values({
      id: 'sohojogiId',
      seq: 0,
    });
    logger.info('Initialized sohojogiId counter');
  }
}

async function run() {
  try {
    await seedPlatformSettings();
    await seedSuperAdmin();
    await seedCounters();
    logger.info('Seeding completed successfully.');
  } catch (error) {
    logger.error('Seeding failed:', error);
  } finally {
    await disconnectDB();
    process.exit(0);
  }
}

run();
