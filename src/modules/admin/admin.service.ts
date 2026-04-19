import { eq, desc, count, sql } from 'drizzle-orm';
import { db } from '../../config/db';
import {
  providerProfiles,
  users,
  providerDevices,
  providerServices,
  bookings,
  vouchers,
  paymentTransactions,
} from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { ApprovalStatus, VoucherStatus, PaymentStatus } from '../../shared/enums';

interface ListProvidersQuery {
  page?: number;
  limit?: number;
  status?: string;
}

export async function listProviders(query: ListProvidersQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (query.status) {
    conditions.push(eq(providerProfiles.approvalStatus, query.status as ApprovalStatus));
  }

  const baseQuery = conditions.length > 0
    ? db.select().from(providerProfiles).where(conditions[0])
    : db.select().from(providerProfiles);

  const countQuery = conditions.length > 0
    ? db.select({ total: count() }).from(providerProfiles).where(conditions[0])
    : db.select({ total: count() }).from(providerProfiles);

  const [providers, [totalResult]] = await Promise.all([
    baseQuery.orderBy(desc(providerProfiles.createdAt)).limit(limit).offset(offset),
    countQuery,
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: providers,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function getProviderDetail(id: string) {
  const [provider] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.id, id))
    .limit(1);

  if (!provider) {
    throw new AppError(
      'Provider not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [user, devices, services] = await Promise.all([
    db
      .select()
      .from(users)
      .where(eq(users.id, provider.userId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    db
      .select()
      .from(providerDevices)
      .where(eq(providerDevices.providerId, id))
      .orderBy(desc(providerDevices.lastSeenAt)),
    db
      .select()
      .from(providerServices)
      .where(eq(providerServices.providerId, id))
      .orderBy(desc(providerServices.createdAt)),
  ]);

  return {
    ...provider,
    user,
    devices,
    services,
  };
}

export async function approveProvider(id: string, adminNotes?: string) {
  const [provider] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.id, id))
    .limit(1);

  if (!provider) {
    throw new AppError(
      'Provider not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(providerProfiles)
    .set({
      approvalStatus: ApprovalStatus.APPROVED,
      adminNotes: adminNotes ?? provider.adminNotes,
      updatedAt: new Date(),
    })
    .where(eq(providerProfiles.id, id))
    .returning();

  logger.info(`Provider approved: ${id}`);

  return updated;
}

export async function rejectProvider(id: string, adminNotes?: string) {
  const [provider] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.id, id))
    .limit(1);

  if (!provider) {
    throw new AppError(
      'Provider not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(providerProfiles)
    .set({
      approvalStatus: ApprovalStatus.REJECTED,
      adminNotes: adminNotes ?? provider.adminNotes,
      updatedAt: new Date(),
    })
    .where(eq(providerProfiles.id, id))
    .returning();

  logger.info(`Provider rejected: ${id}`);

  return updated;
}

interface ListBookingsQuery {
  page?: number;
  limit?: number;
  status?: string;
}

export async function listAllBookings(query: ListBookingsQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (query.status) {
    conditions.push(eq(bookings.status, query.status as any));
  }

  const baseQuery = conditions.length > 0
    ? db.select().from(bookings).where(conditions[0])
    : db.select().from(bookings);

  const countQuery = conditions.length > 0
    ? db.select({ total: count() }).from(bookings).where(conditions[0])
    : db.select({ total: count() }).from(bookings);

  const [items, [totalResult]] = await Promise.all([
    baseQuery.orderBy(desc(bookings.createdAt)).limit(limit).offset(offset),
    countQuery,
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: items,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function getDashboardStats() {
  const [
    [usersCount],
    [providersCount],
    [bookingsCount],
    [revenueResult],
  ] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(providerProfiles),
    db.select({ total: count() }).from(bookings),
    db
      .select({
        total: sql<number>`coalesce(sum(${paymentTransactions.amount}), 0)`,
      })
      .from(paymentTransactions)
      .where(eq(paymentTransactions.status, PaymentStatus.SUCCESS)),
  ]);

  return {
    totalUsers: usersCount?.total ?? 0,
    totalProviders: providersCount?.total ?? 0,
    totalBookings: bookingsCount?.total ?? 0,
    totalRevenue: revenueResult?.total ?? 0,
  };
}

interface IssueVoucherData {
  userId: string;
  amount: number;
  reason: string;
  expiresInDays: number;
}

export async function issueVoucher(data: IssueVoucherData) {
  // Generate unique voucher code using nanoid-style approach
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SHJ-';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + data.expiresInDays);

  const [voucher] = await db
    .insert(vouchers)
    .values({
      userId: data.userId,
      code,
      amount: data.amount,
      status: VoucherStatus.ACTIVE,
      reason: data.reason,
      expiresAt,
    })
    .returning();

  logger.info(`Voucher issued: ${code} for user ${data.userId}, amount: ${data.amount}`);

  return voucher;
}
