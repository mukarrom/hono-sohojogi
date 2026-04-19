import { db } from '../../config/db';
import { addresses } from '../../db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';

/**
 * Create a new address for the user.
 */
export async function create(
  userId: string,
  data: {
    label?: 'home' | 'office' | 'other';
    address: string;
    longitude: number;
    latitude: number;
    instructions?: string;
  },
) {
  const [address] = await db
    .insert(addresses)
    .values({
      userId,
      label: data.label ?? 'home',
      address: data.address,
      longitude: data.longitude,
      latitude: data.latitude,
      instructions: data.instructions,
    })
    .returning();

  return address;
}

/**
 * Get all addresses belonging to the user.
 */
export async function getAll(userId: string) {
  return db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.createdAt));
}

/**
 * Get a single address by ID — ensures ownership.
 */
export async function getById(userId: string, addressId: string) {
  const address = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!address) {
    throw new AppError(
      'Address not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return address;
}

/**
 * Update an address — ensures ownership.
 */
export async function update(
  userId: string,
  addressId: string,
  data: {
    label?: 'home' | 'office' | 'other';
    address?: string;
    longitude?: number;
    latitude?: number;
    instructions?: string;
  },
) {
  // Verify ownership first
  const existing = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!existing) {
    throw new AppError(
      'Address not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const updatePayload: Record<string, unknown> = { updatedAt: new Date() };

  if (data.label !== undefined) updatePayload.label = data.label;
  if (data.address !== undefined) updatePayload.address = data.address;
  if (data.instructions !== undefined) updatePayload.instructions = data.instructions;
  if (data.longitude !== undefined) updatePayload.longitude = data.longitude;
  if (data.latitude !== undefined) updatePayload.latitude = data.latitude;

  const [updated] = await db
    .update(addresses)
    .set(updatePayload)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
    .returning();

  return updated;
}

/**
 * Delete an address — ensures ownership.
 */
export async function remove(userId: string, addressId: string) {
  const deleted = await db
    .delete(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
    .returning({ id: addresses.id })
    .then((rows) => rows[0] ?? null);

  if (!deleted) {
    throw new AppError(
      'Address not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }
}
