import { eq, and, or, like, count, sql } from 'drizzle-orm';
import { db } from '../../config/db';
import { users } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { processAndUploadAvatar, logger } from '../../shared/utils';
import { UserRole } from '../../shared/enums';

export async function getProfile(userId: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  return user;
}

export async function updateProfile(
  userId: string,
  data: { fullName?: string; fcmToken?: string },
) {
  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (data.fullName !== undefined) updateData.fullName = data.fullName;
  if (data.fcmToken !== undefined) updateData.fcmToken = data.fcmToken;

  const [updated] = await db
    .update(users)
    .set(updateData)
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  return updated;
}

export async function updateAvatar(userId: string, buffer: Buffer) {
  // Fetch current user to get existing avatar URL
  const [user] = await db
    .select({ avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  const avatarUrl = await processAndUploadAvatar(
    buffer,
    user.avatarUrl || undefined,
  );

  await db
    .update(users)
    .set({ avatarUrl, updatedAt: new Date() })
    .where(eq(users.id, userId));

  return avatarUrl;
}

interface GetAllUsersQuery {
  search?: string;
  role?: UserRole;
  page?: number;
  limit?: number;
}

export async function getAllUsers(query: GetAllUsersQuery) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const offset = (page - 1) * limit;

  // Build where conditions
  const conditions = [];

  if (query.search) {
    const searchPattern = `%${query.search}%`;
    conditions.push(
      or(
        like(users.fullName, searchPattern),
        like(users.mobile, searchPattern),
      ),
    );
  }

  if (query.role) {
    conditions.push(eq(users.role, query.role));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Execute count and data queries in parallel
  const [countResult, userList] = await Promise.all([
    db
      .select({ total: count() })
      .from(users)
      .where(whereClause),
    db
      .select()
      .from(users)
      .where(whereClause)
      .limit(limit)
      .offset(offset)
      .orderBy(users.createdAt),
  ]);

  const totalDocuments = countResult[0]?.total ?? 0;

  return {
    users: userList,
    meta: {
      totalDocuments,
      totalPages: Math.ceil(totalDocuments / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function getUserById(userId: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  return user;
}

export async function blockUser(userId: string) {
  const [updated] = await db
    .update(users)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  logger.info(`User ${userId} has been blocked`);
  return updated;
}

export async function unblockUser(userId: string) {
  const [updated] = await db
    .update(users)
    .set({ isActive: true, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  logger.info(`User ${userId} has been unblocked`);
  return updated;
}

export async function assignRole(userId: string, role: UserRole) {
  const [updated] = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError(
      'User not found',
      ErrorCodeStatus[ErrorCode.USER_NOT_FOUND],
      ErrorCode.USER_NOT_FOUND,
    );
  }

  logger.info(`User ${userId} role changed to ${role}`);
  return updated;
}
