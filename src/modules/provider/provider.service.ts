import { db } from '../../config/db';
import {
  providerProfiles,
  providerDevices,
  providerSchedules,
  users,
  counters,
  platformSettings,
  PLATFORM_SETTINGS_KEYS,
} from '../../db/schema';
import { eq, and, desc, sql, count } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { processAndUploadKYCSelfie, uploadKYCDocument } from '../../shared/utils';
import { logger } from '../../shared/utils';
import { getPresignedUrl } from '../../config/r2';
import { ApprovalStatus, DeviceRiskFlag } from '../../shared/enums';

// ════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════

async function findProviderByUserId(userId: string) {
  const [profile] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.userId, userId))
    .limit(1);
  return profile ?? null;
}

async function generateSohojogiId(): Promise<string> {
  const [row] = await db
    .insert(counters)
    .values({ id: 'sohojogiId', seq: 1 })
    .onConflictDoUpdate({
      target: counters.id,
      set: { seq: sql`${counters.seq} + 1` },
    })
    .returning();

  const seq = row!.seq;
  return `SJ-${String(seq).padStart(5, '0')}`;
}

// ════════════════════════════════════════════════════════════
// Profile
// ════════════════════════════════════════════════════════════

export async function getProfile(userId: string) {
  let profile = await findProviderByUserId(userId);

  if (!profile) {
    const sohojogiId = await generateSohojogiId();

    const [created] = await db
      .insert(providerProfiles)
      .values({
        userId,
        sohojogiId,
      })
      .returning();

    profile = created!;
    logger.info(`Auto-created provider profile for userId=${userId}, sohojogiId=${sohojogiId}`);
  }

  return profile;
}

export async function updateProfile(
  userId: string,
  data: {
    fullName?: string;
    email?: string;
    address?: string;
    bio?: string;
    hourlyRateDefault?: number;
  },
) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(providerProfiles)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(providerProfiles.userId, userId))
    .returning();

  // Sync fullName to users table if provided
  if (data.fullName) {
    await db
      .update(users)
      .set({ fullName: data.fullName, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }

  return updated;
}

// ════════════════════════════════════════════════════════════
// Availability
// ════════════════════════════════════════════════════════════

export async function updateAvailability(userId: string, isAvailable: boolean) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(providerProfiles)
    .set({ isAvailable, updatedAt: new Date() })
    .where(eq(providerProfiles.userId, userId))
    .returning();

  return updated;
}

// ════════════════════════════════════════════════════════════
// Daily Schedule
// ════════════════════════════════════════════════════════════

export async function getDailySchedule(providerId: string) {
  const schedules = await db
    .select()
    .from(providerSchedules)
    .where(eq(providerSchedules.providerId, providerId))
    .orderBy(providerSchedules.weekday);

  return schedules;
}

export async function updateDailySchedule(
  providerId: string,
  data: { weekday: number; startTime: string; endTime: string; isEnabled: boolean },
) {
  const now = new Date();

  const [existing] = await db
    .select()
    .from(providerSchedules)
    .where(
      and(
        eq(providerSchedules.providerId, providerId),
        eq(providerSchedules.weekday, data.weekday),
      ),
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(providerSchedules)
      .set({
        startTime: data.startTime,
        endTime: data.endTime,
        isEnabled: data.isEnabled,
        updatedAt: now,
      })
      .where(eq(providerSchedules.id, existing.id))
      .returning();

    return updated;
  }

  const [created] = await db
    .insert(providerSchedules)
    .values({
      providerId,
      weekday: data.weekday,
      startTime: data.startTime,
      endTime: data.endTime,
      isEnabled: data.isEnabled,
    })
    .returning();

  return created;
}

// ════════════════════════════════════════════════════════════
// KYC – Liveness Selfie
// ════════════════════════════════════════════════════════════

export async function uploadLivenessSelfie(userId: string, buffer: Buffer) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const selfieUrl = await processAndUploadKYCSelfie(buffer);

  const [updated] = await db
    .update(providerProfiles)
    .set({ livenessSelfieUrl: selfieUrl, updatedAt: new Date() })
    .where(eq(providerProfiles.userId, userId))
    .returning();

  return updated;
}

// ════════════════════════════════════════════════════════════
// KYC – Submit NID Documents
// ════════════════════════════════════════════════════════════

export async function submitKyc(
  userId: string,
  nidFrontBuffer: Buffer,
  nidBackBuffer: Buffer,
) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  if (
    profile.approvalStatus === ApprovalStatus.PENDING_VERIFY ||
    profile.approvalStatus === ApprovalStatus.APPROVED
  ) {
    throw new AppError(
      'KYC already submitted or approved',
      ErrorCodeStatus[ErrorCode.KYC_ALREADY_SUBMITTED],
      ErrorCode.KYC_ALREADY_SUBMITTED,
    );
  }

  // Upload NID documents to R2
  const [nidFrontR2Key, nidBackR2Key] = await Promise.all([
    uploadKYCDocument(nidFrontBuffer, profile.id, 'front'),
    uploadKYCDocument(nidBackBuffer, profile.id, 'back'),
  ]);

  // Generate presigned URLs for immediate access
  const [nidFrontUrl, nidBackUrl] = await Promise.all([
    getPresignedUrl(nidFrontR2Key),
    getPresignedUrl(nidBackR2Key),
  ]);

  // Calculate basic NID risk score (0 = best, higher = riskier)
  let nidScore = 0;
  if (!profile.livenessSelfieUrl) nidScore += 30; // No selfie uploaded
  if (!profile.fullName) nidScore += 20; // Missing name

  const [updated] = await db
    .update(providerProfiles)
    .set({
      nidFrontR2Key,
      nidBackR2Key,
      nidFrontUrl,
      nidBackUrl,
      nidScore,
      approvalStatus: ApprovalStatus.PENDING_VERIFY,
      updatedAt: new Date(),
    })
    .where(eq(providerProfiles.userId, userId))
    .returning();

  logger.info(`KYC submitted for provider=${profile.id}, userId=${userId}`);
  return updated;
}

// ════════════════════════════════════════════════════════════
// KYC – Get Document URLs
// ════════════════════════════════════════════════════════════

export async function getKycDocumentUrl(userId: string) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const urls: { nidFrontUrl?: string; nidBackUrl?: string; livenessSelfieUrl?: string } = {};

  if (profile.nidFrontR2Key) {
    urls.nidFrontUrl = await getPresignedUrl(profile.nidFrontR2Key);
  }
  if (profile.nidBackR2Key) {
    urls.nidBackUrl = await getPresignedUrl(profile.nidBackR2Key);
  }
  if (profile.livenessSelfieUrl) {
    urls.livenessSelfieUrl = profile.livenessSelfieUrl;
  }

  return urls;
}

// ════════════════════════════════════════════════════════════
// KYC – Admin Verify
// ════════════════════════════════════════════════════════════

export async function verifyKyc(
  providerId: string,
  action: 'approve' | 'reject',
  adminNotes?: string,
) {
  const [profile] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.id, providerId))
    .limit(1);

  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  if (profile.approvalStatus !== ApprovalStatus.PENDING_VERIFY) {
    throw new AppError(
      'KYC is not in pending verification state',
      ErrorCodeStatus[ErrorCode.KYC_NOT_SUBMITTED],
      ErrorCode.KYC_NOT_SUBMITTED,
    );
  }

  const approvalStatus =
    action === 'approve' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

  const updateData: Record<string, unknown> = {
    approvalStatus,
    updatedAt: new Date(),
  };
  if (adminNotes !== undefined) {
    updateData.adminNotes = adminNotes;
  }

  const [updated] = await db
    .update(providerProfiles)
    .set(updateData)
    .where(eq(providerProfiles.id, providerId))
    .returning();

  logger.info(`KYC ${action}d for provider=${providerId}`);
  return updated;
}

// ════════════════════════════════════════════════════════════
// Service Area
// ════════════════════════════════════════════════════════════

export async function getServiceArea(userId: string) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  return {
    mode: profile.serviceAreaMode,
    longitude: profile.serviceAreaLongitude,
    latitude: profile.serviceAreaLatitude,
    radiusKm: profile.serviceAreaRadiusKm,
    displayAddress: profile.serviceAreaDisplayAddress,
  };
}

export async function updateServiceArea(
  userId: string,
  data: {
    mode: string;
    longitude?: number;
    latitude?: number;
    radiusKm?: number;
    displayAddress?: string;
  },
) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const updatePayload: Record<string, unknown> = {
    serviceAreaMode: data.mode,
    updatedAt: new Date(),
  };
  if (data.longitude !== undefined) updatePayload.serviceAreaLongitude = data.longitude;
  if (data.latitude !== undefined) updatePayload.serviceAreaLatitude = data.latitude;
  if (data.radiusKm !== undefined) updatePayload.serviceAreaRadiusKm = data.radiusKm;
  if (data.displayAddress !== undefined) updatePayload.serviceAreaDisplayAddress = data.displayAddress;

  const [updated] = await db
    .update(providerProfiles)
    .set(updatePayload)
    .where(eq(providerProfiles.userId, userId))
    .returning();

  return {
    mode: updated!.serviceAreaMode,
    longitude: updated!.serviceAreaLongitude,
    latitude: updated!.serviceAreaLatitude,
    radiusKm: updated!.serviceAreaRadiusKm,
    displayAddress: updated!.serviceAreaDisplayAddress,
  };
}

// ════════════════════════════════════════════════════════════
// Device Registration
// ════════════════════════════════════════════════════════════

export async function registerDevice(
  userId: string,
  data: {
    deviceFingerprintHash: string;
    deviceMeta: {
      platform: string;
      osName?: string;
      osVersion?: string;
      deviceModel?: string;
      deviceManufacturer?: string;
      appVersion?: string;
      screenResolution?: string;
      language?: string;
      timezone?: string;
      isEmulator?: boolean;
      isRooted?: boolean;
      isVpn?: boolean;
    };
  },
  ipAddress: string,
) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  // Get device limit from platform settings (default 5)
  let maxDevices = 5;
  const [setting] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.key, PLATFORM_SETTINGS_KEYS.DEVICE_MAX_PER_PROVIDER))
    .limit(1);
  if (setting) maxDevices = setting.value;

  // Count existing devices for this provider
  const [deviceCountResult] = await db
    .select({ total: count() })
    .from(providerDevices)
    .where(eq(providerDevices.providerId, profile.id));

  const existingDeviceCount = deviceCountResult?.total ?? 0;

  // Check if this specific device already exists (for upsert)
  const [existingDevice] = await db
    .select()
    .from(providerDevices)
    .where(
      and(
        eq(providerDevices.providerId, profile.id),
        eq(providerDevices.deviceFingerprintHash, data.deviceFingerprintHash),
      ),
    )
    .limit(1);

  // If device doesn't exist and we've hit the limit, reject
  if (!existingDevice && existingDeviceCount >= maxDevices) {
    throw new AppError(
      `Device limit exceeded. Maximum ${maxDevices} devices allowed.`,
      ErrorCodeStatus[ErrorCode.DEVICE_LIMIT_EXCEEDED],
      ErrorCode.DEVICE_LIMIT_EXCEEDED,
    );
  }

  // Detect risk flags
  const riskFlags: string[] = [];
  const meta = data.deviceMeta;

  if (meta.isEmulator) riskFlags.push(DeviceRiskFlag.EMULATOR);
  if (meta.isRooted) riskFlags.push(DeviceRiskFlag.ROOTED_JAILBROKEN);
  if (meta.isVpn) riskFlags.push(DeviceRiskFlag.VPN_PROXY);

  // Check if device fingerprint is used by other providers (shared device)
  const [sharedCheck] = await db
    .select({ total: count() })
    .from(providerDevices)
    .where(
      and(
        eq(providerDevices.deviceFingerprintHash, data.deviceFingerprintHash),
        sql`${providerDevices.providerId} != ${profile.id}`,
      ),
    );
  if (sharedCheck && sharedCheck.total > 0) {
    riskFlags.push(DeviceRiskFlag.SHARED_DEVICE);
  }

  // Check for excessive devices
  if (existingDeviceCount >= maxDevices - 1 && !existingDevice) {
    riskFlags.push(DeviceRiskFlag.EXCESSIVE_DEVICES);
  }

  // Calculate trust score (100 = fully trusted, lower = riskier)
  let trustScore = 100;
  if (riskFlags.includes(DeviceRiskFlag.EMULATOR)) trustScore -= 40;
  if (riskFlags.includes(DeviceRiskFlag.ROOTED_JAILBROKEN)) trustScore -= 30;
  if (riskFlags.includes(DeviceRiskFlag.VPN_PROXY)) trustScore -= 15;
  if (riskFlags.includes(DeviceRiskFlag.SHARED_DEVICE)) trustScore -= 25;
  if (riskFlags.includes(DeviceRiskFlag.EXCESSIVE_DEVICES)) trustScore -= 10;
  trustScore = Math.max(trustScore, 0);

  const now = new Date();
  let device;

  if (existingDevice) {
    // Upsert: update existing device
    const [updated] = await db
      .update(providerDevices)
      .set({
        deviceMeta: meta,
        ipAddress,
        riskFlags,
        trustScore,
        loginCount: sql`${providerDevices.loginCount} + 1`,
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(providerDevices.id, existingDevice.id))
      .returning();
    device = updated;
  } else {
    // Insert new device
    const [created] = await db
      .insert(providerDevices)
      .values({
        providerId: profile.id,
        deviceFingerprintHash: data.deviceFingerprintHash,
        deviceMeta: meta,
        ipAddress,
        riskFlags,
        trustScore,
        loginCount: 1,
        firstSeenAt: now,
        lastSeenAt: now,
      })
      .returning();
    device = created;
  }

  // Recompute provider-level device risk score (average trust score inverted)
  const allDevices = await db
    .select({ trustScore: providerDevices.trustScore })
    .from(providerDevices)
    .where(eq(providerDevices.providerId, profile.id));

  const avgTrust =
    allDevices.length > 0
      ? allDevices.reduce((sum, d) => sum + (d.trustScore ?? 100), 0) / allDevices.length
      : 100;

  const deviceScore = Math.round(100 - avgTrust); // 0 = best, 100 = worst

  await db
    .update(providerProfiles)
    .set({ deviceScore, updatedAt: now })
    .where(eq(providerProfiles.id, profile.id));

  logger.info(
    `Device registered for provider=${profile.id}, hash=${data.deviceFingerprintHash}, trustScore=${trustScore}`,
  );

  return device;
}

// ════════════════════════════════════════════════════════════
// Device Listing
// ════════════════════════════════════════════════════════════

export async function getDevices(userId: string, page = 1, limit = 20) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const offset = (page - 1) * limit;

  const [devices, [totalResult]] = await Promise.all([
    db
      .select()
      .from(providerDevices)
      .where(eq(providerDevices.providerId, profile.id))
      .orderBy(desc(providerDevices.lastSeenAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(providerDevices)
      .where(eq(providerDevices.providerId, profile.id)),
  ]);

  const total = totalResult?.total ?? 0;

  return {
    devices,
    meta: {
      totalDocuments: total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function getDevice(userId: string, hash: string) {
  const profile = await findProviderByUserId(userId);
  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [device] = await db
    .select()
    .from(providerDevices)
    .where(
      and(
        eq(providerDevices.providerId, profile.id),
        eq(providerDevices.deviceFingerprintHash, hash),
      ),
    )
    .limit(1);

  if (!device) {
    throw new AppError(
      'Device not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return device;
}
