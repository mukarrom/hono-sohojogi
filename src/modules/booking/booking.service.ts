import { db } from '../../config/db';
import {
  bookings,
  bookingExtensions,
  providerServices,
  providerProfiles,
  users,
  serviceCategories,
} from '../../db/schema';
import { eq, and, desc, sql, count } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { calculateInvoice, generatePIN } from '../../shared/utils';
import { UserRole, BookingStatus, WagesType, ExtensionStatus } from '../../shared/enums';

// ── Helpers ────────────────────────────────────────────────────

function getExpectedEndAt(startedAt: Date, quantity: number, wagesType: string): Date {
  const end = new Date(startedAt);
  switch (wagesType) {
    case WagesType.PER_HOUR:
      end.setHours(end.getHours() + quantity);
      break;
    case WagesType.PER_DAY:
      end.setDate(end.getDate() + quantity);
      break;
    case WagesType.FIXED_PRICE:
      // Fixed-price jobs have no time-based end; set 24h as a sensible default
      end.setHours(end.getHours() + 24);
      break;
  }
  return end;
}

// ── Create Booking ─────────────────────────────────────────────

export async function create(
  userId: string,
  data: {
    serviceId: string;
    scheduledAt: string;
    quantity: number;
    serviceAddress: {
      label: string;
      area: string;
      city: string;
      longitude?: number;
      latitude?: number;
    };
  },
) {
  // 1. Find provider service
  const [providerService] = await db
    .select()
    .from(providerServices)
    .where(
      and(
        eq(providerServices.id, data.serviceId),
        eq(providerServices.isActive, true),
        eq(providerServices.isDeleted, false),
      ),
    )
    .limit(1);

  if (!providerService) {
    throw new AppError(
      'Service not found or inactive',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // 2. Get provider profile & verify availability
  const [provider] = await db
    .select()
    .from(providerProfiles)
    .where(eq(providerProfiles.id, providerService.providerId))
    .limit(1);

  if (!provider) {
    throw new AppError(
      'Provider not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  if (!provider.isAvailable) {
    throw new AppError(
      'Provider is currently unavailable',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_AVAILABLE],
      ErrorCode.PROVIDER_NOT_AVAILABLE,
    );
  }

  if (provider.approvalStatus !== 'APPROVED') {
    throw new AppError(
      'Provider is not approved',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_APPROVED],
      ErrorCode.PROVIDER_NOT_APPROVED,
    );
  }

  // 3. Calculate invoice
  const invoice = calculateInvoice(providerService.rate, data.quantity);

  // 4. Generate PIN
  const pin = generatePIN();

  // 5. Create booking
  const [booking] = await db
    .insert(bookings)
    .values({
      customerId: userId,
      providerId: providerService.providerId,
      serviceId: providerService.id,
      categoryId: providerService.categoryId,
      wagesType: providerService.wagesType,
      rate: providerService.rate,
      quantity: data.quantity,
      scheduledAt: new Date(data.scheduledAt),
      serviceAddressLabel: data.serviceAddress.label,
      serviceAddressArea: data.serviceAddress.area,
      serviceAddressCity: data.serviceAddress.city,
      serviceAddressLongitude: data.serviceAddress.longitude ?? null,
      serviceAddressLatitude: data.serviceAddress.latitude ?? null,
      pin,
      status: BookingStatus.PENDING,
      invoiceBaseValue: invoice.baseValue,
      invoicePlatformFeePercent: invoice.platformFeePercent,
      invoicePlatformFee: invoice.platformFee,
      invoiceVatRate: invoice.vatRate,
      invoiceVatAmount: invoice.vatAmount,
      invoiceTotalInvoice: invoice.totalInvoice,
      invoiceAdvancePercent: invoice.advancePercent,
      invoiceAdvanceAmount: invoice.advanceAmount,
      invoiceDueAmount: invoice.dueAmount,
    })
    .returning();

  return booking;
}

// ── List Bookings ──────────────────────────────────────────────

export async function list(
  userId: string,
  role: string,
  query: { status?: string; page?: number; limit?: number },
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const offset = (page - 1) * limit;

  // Build conditions based on role
  const roleCondition =
    role === UserRole.CUSTOMER
      ? eq(bookings.customerId, userId)
      : eq(bookings.providerId, await getProviderIdForUser(userId));

  const conditions = query.status
    ? and(roleCondition, eq(bookings.status, query.status as any))
    : roleCondition;

  const [items, [totalResult]] = await Promise.all([
    db
      .select()
      .from(bookings)
      .where(conditions)
      .orderBy(desc(bookings.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(bookings)
      .where(conditions),
  ]);

  const total = totalResult?.total ?? 0;

  return {
    data: items,
    meta: {
      totalDocuments: total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

// ── Get By ID ──────────────────────────────────────────────────

export async function getById(userId: string, id: string) {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, id))
    .limit(1);

  if (!booking) {
    throw new AppError(
      'Booking not found',
      ErrorCodeStatus[ErrorCode.BOOKING_NOT_FOUND],
      ErrorCode.BOOKING_NOT_FOUND,
    );
  }

  // Verify access: must be customer or provider
  const providerId = await getProviderIdForUserSafe(userId);
  if (booking.customerId !== userId && booking.providerId !== providerId) {
    throw new AppError(
      'You do not have access to this booking',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  return booking;
}

// ── Accept Booking ─────────────────────────────────────────────

export async function accept(userId: string, bookingId: string) {
  const booking = await getBookingForProvider(userId, bookingId);

  if (booking.status !== BookingStatus.PENDING) {
    throw new AppError(
      `Cannot accept booking with status '${booking.status}'. Expected 'PENDING'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.CONFIRMED,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Cancel Booking ─────────────────────────────────────────────

const CANCELLABLE_STATUSES: string[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

export async function cancel(userId: string, bookingId: string, reason?: string) {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking) {
    throw new AppError(
      'Booking not found',
      ErrorCodeStatus[ErrorCode.BOOKING_NOT_FOUND],
      ErrorCode.BOOKING_NOT_FOUND,
    );
  }

  // Verify access
  const providerId = await getProviderIdForUserSafe(userId);
  if (booking.customerId !== userId && booking.providerId !== providerId) {
    throw new AppError(
      'You do not have access to this booking',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  if (!CANCELLABLE_STATUSES.includes(booking.status)) {
    throw new AppError(
      `Cannot cancel booking with status '${booking.status}'`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date(),
      cancellationReason: reason ?? null,
      cancelledBy: userId,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Verify PIN ─────────────────────────────────────────────────

export async function verifyPin(userId: string, bookingId: string, pin: string) {
  const booking = await getBookingForProvider(userId, bookingId);

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new AppError(
      `Cannot verify PIN for booking with status '${booking.status}'. Expected 'CONFIRMED'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  if (booking.pin !== pin) {
    throw new AppError(
      'Invalid PIN',
      ErrorCodeStatus[ErrorCode.INVALID_PIN],
      ErrorCode.INVALID_PIN,
    );
  }

  const now = new Date();
  const expectedEndAt = getExpectedEndAt(now, booking.quantity, booking.wagesType);

  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.IN_PROGRESS,
      startedAt: now,
      expectedEndAt,
      updatedAt: now,
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Request Extension ──────────────────────────────────────────

export async function requestExtension(
  userId: string,
  bookingId: string,
  extraQuantity: number,
) {
  const booking = await getBookingForProvider(userId, bookingId);

  if (booking.status !== BookingStatus.IN_PROGRESS) {
    throw new AppError(
      `Cannot request extension for booking with status '${booking.status}'. Expected 'IN_PROGRESS'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  // Check for existing pending extension
  const [existingExtension] = await db
    .select()
    .from(bookingExtensions)
    .where(
      and(
        eq(bookingExtensions.bookingId, bookingId),
        eq(bookingExtensions.status, ExtensionStatus.PENDING),
      ),
    )
    .limit(1);

  if (existingExtension) {
    throw new AppError(
      'A pending extension already exists for this booking',
      ErrorCodeStatus[ErrorCode.EXTENSION_ALREADY_EXISTS],
      ErrorCode.EXTENSION_ALREADY_EXISTS,
    );
  }

  // Calculate extension invoice
  const extensionInvoice = calculateInvoice(booking.rate, extraQuantity);

  // Create extension record
  const [extension] = await db
    .insert(bookingExtensions)
    .values({
      bookingId,
      extraQuantity,
      invoiceBaseValue: extensionInvoice.baseValue,
      invoicePlatformFeePercent: extensionInvoice.platformFeePercent,
      invoicePlatformFee: extensionInvoice.platformFee,
      invoiceVatRate: extensionInvoice.vatRate,
      invoiceVatAmount: extensionInvoice.vatAmount,
      invoiceTotalInvoice: extensionInvoice.totalInvoice,
      invoiceAdvancePercent: extensionInvoice.advancePercent,
      invoiceAdvanceAmount: extensionInvoice.advanceAmount,
      invoiceDueAmount: extensionInvoice.dueAmount,
      status: ExtensionStatus.PENDING,
    })
    .returning();

  // Update booking status to EXTENDING
  await db
    .update(bookings)
    .set({
      status: BookingStatus.EXTENDING,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId));

  return extension;
}

// ── Approve Extension ──────────────────────────────────────────

export async function approveExtension(userId: string, bookingId: string) {
  const booking = await getBookingForCustomer(userId, bookingId);

  if (booking.status !== BookingStatus.EXTENDING) {
    throw new AppError(
      `Cannot approve extension for booking with status '${booking.status}'. Expected 'EXTENDING'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  // Find the pending extension
  const [extension] = await db
    .select()
    .from(bookingExtensions)
    .where(
      and(
        eq(bookingExtensions.bookingId, bookingId),
        eq(bookingExtensions.status, ExtensionStatus.PENDING),
      ),
    )
    .limit(1);

  if (!extension) {
    throw new AppError(
      'No pending extension found',
      ErrorCodeStatus[ErrorCode.EXTENSION_NOT_FOUND],
      ErrorCode.EXTENSION_NOT_FOUND,
    );
  }

  // Update extension status
  await db
    .update(bookingExtensions)
    .set({
      status: ExtensionStatus.APPROVED,
      resolvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(bookingExtensions.id, extension.id));

  // Update booking: add quantity, recalculate invoice, set back to IN_PROGRESS
  const newQuantity = booking.quantity + extension.extraQuantity;
  const newInvoice = calculateInvoice(booking.rate, newQuantity);

  // Recalculate expectedEndAt if startedAt exists
  let newExpectedEndAt = booking.expectedEndAt;
  if (booking.startedAt) {
    newExpectedEndAt = getExpectedEndAt(booking.startedAt, newQuantity, booking.wagesType);
  }

  const [updated] = await db
    .update(bookings)
    .set({
      quantity: newQuantity,
      status: BookingStatus.IN_PROGRESS,
      invoiceBaseValue: newInvoice.baseValue,
      invoicePlatformFeePercent: newInvoice.platformFeePercent,
      invoicePlatformFee: newInvoice.platformFee,
      invoiceVatRate: newInvoice.vatRate,
      invoiceVatAmount: newInvoice.vatAmount,
      invoiceTotalInvoice: newInvoice.totalInvoice,
      invoiceAdvancePercent: newInvoice.advancePercent,
      invoiceAdvanceAmount: newInvoice.advanceAmount,
      invoiceDueAmount: newInvoice.dueAmount,
      expectedEndAt: newExpectedEndAt,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Reject Extension ───────────────────────────────────────────

export async function rejectExtension(userId: string, bookingId: string) {
  const booking = await getBookingForCustomer(userId, bookingId);

  if (booking.status !== BookingStatus.EXTENDING) {
    throw new AppError(
      `Cannot reject extension for booking with status '${booking.status}'. Expected 'EXTENDING'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  // Find the pending extension
  const [extension] = await db
    .select()
    .from(bookingExtensions)
    .where(
      and(
        eq(bookingExtensions.bookingId, bookingId),
        eq(bookingExtensions.status, ExtensionStatus.PENDING),
      ),
    )
    .limit(1);

  if (!extension) {
    throw new AppError(
      'No pending extension found',
      ErrorCodeStatus[ErrorCode.EXTENSION_NOT_FOUND],
      ErrorCode.EXTENSION_NOT_FOUND,
    );
  }

  // Update extension status
  await db
    .update(bookingExtensions)
    .set({
      status: ExtensionStatus.REJECTED,
      resolvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(bookingExtensions.id, extension.id));

  // Set booking back to IN_PROGRESS
  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.IN_PROGRESS,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Cash Received ──────────────────────────────────────────────

export async function cashReceived(userId: string, bookingId: string) {
  const booking = await getBookingForProvider(userId, bookingId);

  if (booking.status !== BookingStatus.TIME_ENDED) {
    throw new AppError(
      `Cannot mark cash received for booking with status '${booking.status}'. Expected 'TIME_ENDED'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.CASH_VERIFY,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Cash Confirm ───────────────────────────────────────────────

export async function cashConfirm(userId: string, bookingId: string) {
  const booking = await getBookingForCustomer(userId, bookingId);

  if (booking.status !== BookingStatus.CASH_VERIFY) {
    throw new AppError(
      `Cannot confirm cash for booking with status '${booking.status}'. Expected 'CASH_VERIFY'.`,
      ErrorCodeStatus[ErrorCode.INVALID_BOOKING_STATUS],
      ErrorCode.INVALID_BOOKING_STATUS,
    );
  }

  const [updated] = await db
    .update(bookings)
    .set({
      status: BookingStatus.COMPLETED,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  return updated;
}

// ── Internal Helpers ───────────────────────────────────────────

async function getProviderIdForUser(userId: string): Promise<string> {
  const [profile] = await db
    .select({ id: providerProfiles.id })
    .from(providerProfiles)
    .where(eq(providerProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError(
      'Provider profile not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  return profile.id;
}

async function getProviderIdForUserSafe(userId: string): Promise<string | null> {
  const [profile] = await db
    .select({ id: providerProfiles.id })
    .from(providerProfiles)
    .where(eq(providerProfiles.userId, userId))
    .limit(1);

  return profile?.id ?? null;
}

async function getBookingForProvider(userId: string, bookingId: string) {
  const providerId = await getProviderIdForUser(userId);

  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking) {
    throw new AppError(
      'Booking not found',
      ErrorCodeStatus[ErrorCode.BOOKING_NOT_FOUND],
      ErrorCode.BOOKING_NOT_FOUND,
    );
  }

  if (booking.providerId !== providerId) {
    throw new AppError(
      'You do not have access to this booking',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  return booking;
}

async function getBookingForCustomer(userId: string, bookingId: string) {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking) {
    throw new AppError(
      'Booking not found',
      ErrorCodeStatus[ErrorCode.BOOKING_NOT_FOUND],
      ErrorCode.BOOKING_NOT_FOUND,
    );
  }

  if (booking.customerId !== userId) {
    throw new AppError(
      'You do not have access to this booking',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  return booking;
}
