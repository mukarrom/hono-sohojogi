import { db } from '../../config/db';
import { customers, users } from '../../db/schema';
import { eq, and, desc, sql, count, like, asc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { processAndUploadAvatar } from '../../shared/utils';

/**
 * Get or auto-create the customer record for the authenticated user.
 */
export async function getProfile(userId: string) {
  let customer = await db
    .select({
      id: customers.id,
      userId: customers.userId,
      email: customers.email,
      pushNotificationEnabled: customers.pushNotificationEnabled,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
      user: {
        id: users.id,
        mobile: users.mobile,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        isActive: users.isActive,
        role: users.role,
      },
    })
    .from(customers)
    .innerJoin(users, eq(customers.userId, users.id))
    .where(eq(customers.userId, userId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!customer) {
    await db.insert(customers).values({ userId });

    customer = await db
      .select({
        id: customers.id,
        userId: customers.userId,
        email: customers.email,
        pushNotificationEnabled: customers.pushNotificationEnabled,
        createdAt: customers.createdAt,
        updatedAt: customers.updatedAt,
        user: {
          id: users.id,
          mobile: users.mobile,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
          isActive: users.isActive,
          role: users.role,
        },
      })
      .from(customers)
      .innerJoin(users, eq(customers.userId, users.id))
      .where(eq(customers.userId, userId))
      .limit(1)
      .then((rows) => rows[0]!);
  }

  return customer;
}

/**
 * Update profile fields (email/pushNotificationEnabled on Customer; avatar on User).
 */
export async function updateProfile(
  userId: string,
  data: {
    email?: string;
    pushNotificationEnabled?: boolean | string;
  },
  avatarBuffer?: Buffer,
) {
  const customerUpdate: Record<string, unknown> = {};
  const userUpdate: Record<string, unknown> = {};

  if (data.email !== undefined) customerUpdate.email = data.email;

  if (data.pushNotificationEnabled !== undefined) {
    if (data.pushNotificationEnabled === 'true' || data.pushNotificationEnabled === true) {
      customerUpdate.pushNotificationEnabled = true;
    } else if (data.pushNotificationEnabled === 'false' || data.pushNotificationEnabled === false) {
      customerUpdate.pushNotificationEnabled = false;
    }
  }

  if (avatarBuffer) {
    const existingUser = await db
      .select({ avatarUrl: users.avatarUrl })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .then((rows) => rows[0]);

    const avatarUrl = await processAndUploadAvatar(
      avatarBuffer,
      existingUser?.avatarUrl || undefined,
    );
    userUpdate.avatarUrl = avatarUrl;
  }

  const ops: Promise<unknown>[] = [];

  if (Object.keys(userUpdate).length > 0) {
    ops.push(
      db
        .update(users)
        .set({ ...userUpdate, updatedAt: new Date() })
        .where(eq(users.id, userId)),
    );
  }

  if (Object.keys(customerUpdate).length > 0) {
    ops.push(
      db
        .update(customers)
        .set({ ...customerUpdate, updatedAt: new Date() })
        .where(eq(customers.userId, userId)),
    );
  }

  if (ops.length > 0) await Promise.all(ops);

  return getProfile(userId);
}

/**
 * Admin — list all customers with pagination, joined with user data.
 */
export async function getAllCustomers(query: {
  page?: string;
  limit?: string;
  search?: string;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const offset = (page - 1) * limit;

  const conditions = [];

  if (query.search) {
    conditions.push(like(customers.email, `%${query.search}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: customers.id,
        userId: customers.userId,
        email: customers.email,
        pushNotificationEnabled: customers.pushNotificationEnabled,
        createdAt: customers.createdAt,
        updatedAt: customers.updatedAt,
        user: {
          id: users.id,
          mobile: users.mobile,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
          isActive: users.isActive,
          role: users.role,
        },
      })
      .from(customers)
      .innerJoin(users, eq(customers.userId, users.id))
      .where(whereClause)
      .orderBy(desc(customers.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(customers)
      .innerJoin(users, eq(customers.userId, users.id))
      .where(whereClause)
      .then((r) => r[0]?.total ?? 0),
  ]);

  return {
    customers: rows,
    meta: {
      totalDocuments: totalResult,
      totalPages: Math.ceil(totalResult / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

/**
 * Admin — get a single customer by their customer ID.
 */
export async function getCustomerById(customerId: string) {
  const customer = await db
    .select({
      id: customers.id,
      userId: customers.userId,
      email: customers.email,
      pushNotificationEnabled: customers.pushNotificationEnabled,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
      user: {
        id: users.id,
        mobile: users.mobile,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        isActive: users.isActive,
        role: users.role,
      },
    })
    .from(customers)
    .innerJoin(users, eq(customers.userId, users.id))
    .where(eq(customers.id, customerId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!customer) {
    throw new AppError(
      'Customer not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return customer;
}

/**
 * Admin — activate or deactivate a customer account.
 * Finds the customer by customerId, then updates isActive on the linked user.
 */
export async function changeStatus(customerId: string, isActive: boolean) {
  const customer = await db
    .select({ userId: customers.userId })
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!customer) {
    throw new AppError(
      'Customer not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const [updatedUser] = await db
    .update(users)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(users.id, customer.userId))
    .returning({
      id: users.id,
      mobile: users.mobile,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      isActive: users.isActive,
      role: users.role,
    });

  if (!updatedUser) {
    throw new AppError(
      'Customer not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return updatedUser;
}
