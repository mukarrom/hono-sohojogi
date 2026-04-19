import { eq, and, desc } from 'drizzle-orm';
import { db } from '../../config/db';
import { paymentTransactions, bookings } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { PaymentGateway, PaymentType, PaymentStatus } from '../../shared/enums';

interface InitiatePaymentData {
  bookingId: string;
  gateway: PaymentGateway;
  type: PaymentType;
  idempotencyKey: string;
}

export async function initiate(userId: string, data: InitiatePaymentData) {
  // Check for existing transaction with same idempotency key
  const [existing] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.idempotencyKey, data.idempotencyKey))
    .limit(1);

  if (existing) {
    logger.info(`Duplicate payment initiation detected: ${data.idempotencyKey}`);
    return existing;
  }

  // Verify booking exists and belongs to user
  const [booking] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.id, data.bookingId), eq(bookings.customerId, userId)))
    .limit(1);

  if (!booking) {
    throw new AppError(
      'Booking not found',
      ErrorCodeStatus[ErrorCode.BOOKING_NOT_FOUND],
      ErrorCode.BOOKING_NOT_FOUND,
    );
  }

  // Determine amount based on payment type
  const amount =
    data.type === PaymentType.ADVANCE
      ? booking.invoiceAdvanceAmount
      : booking.invoiceTotalInvoice;

  // Generate redirect URL stub based on gateway
  const redirectUrl =
    data.gateway === PaymentGateway.SSLCOMMERZ
      ? `https://sandbox.sslcommerz.com/pay/${data.idempotencyKey}`
      : `https://checkout.sandbox.bka.sh/pay/${data.idempotencyKey}`;

  const [transaction] = await db
    .insert(paymentTransactions)
    .values({
      bookingId: data.bookingId,
      userId,
      amount,
      currency: 'BDT',
      gateway: data.gateway,
      status: PaymentStatus.INITIATED,
      type: data.type,
      idempotencyKey: data.idempotencyKey,
      redirectUrl,
    })
    .returning();

  logger.info(`Payment initiated: ${transaction.id} for booking ${data.bookingId}`);

  return transaction;
}

export async function sslcommerzCallback(data: Record<string, unknown>) {
  const tranId = data.tran_id as string | undefined;
  const status = data.status as string | undefined;

  if (!tranId) {
    logger.warn('SSLCommerz callback missing tran_id');
    return { received: true };
  }

  const [transaction] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.idempotencyKey, tranId))
    .limit(1);

  if (!transaction) {
    logger.warn(`SSLCommerz callback: transaction not found for tran_id ${tranId}`);
    return { received: true };
  }

  // Map SSLCommerz status to internal status
  let newStatus: PaymentStatus;
  if (status === 'VALID' || status === 'VALIDATED') {
    newStatus = PaymentStatus.SUCCESS;
  } else if (status === 'FAILED') {
    newStatus = PaymentStatus.FAILED;
  } else {
    newStatus = PaymentStatus.PENDING;
  }

  await db
    .update(paymentTransactions)
    .set({
      status: newStatus,
      gatewayTransactionId: (data.val_id as string) ?? null,
      gatewayResponse: data,
      updatedAt: new Date(),
    })
    .where(eq(paymentTransactions.id, transaction.id));

  logger.info(`SSLCommerz IPN processed: ${transaction.id} -> ${newStatus}`);

  return { received: true, transactionId: transaction.id, status: newStatus };
}

export async function bkashCallback(data: Record<string, unknown>) {
  const paymentID = data.paymentID as string | undefined;
  const statusField = data.transactionStatus as string | undefined;

  if (!paymentID) {
    logger.warn('bKash callback missing paymentID');
    return { received: true };
  }

  const [transaction] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.idempotencyKey, paymentID))
    .limit(1);

  if (!transaction) {
    logger.warn(`bKash callback: transaction not found for paymentID ${paymentID}`);
    return { received: true };
  }

  let newStatus: PaymentStatus;
  if (statusField === 'Completed') {
    newStatus = PaymentStatus.SUCCESS;
  } else if (statusField === 'Failed') {
    newStatus = PaymentStatus.FAILED;
  } else {
    newStatus = PaymentStatus.PENDING;
  }

  await db
    .update(paymentTransactions)
    .set({
      status: newStatus,
      gatewayTransactionId: (data.trxID as string) ?? null,
      gatewayResponse: data,
      updatedAt: new Date(),
    })
    .where(eq(paymentTransactions.id, transaction.id));

  logger.info(`bKash IPN processed: ${transaction.id} -> ${newStatus}`);

  return { received: true, transactionId: transaction.id, status: newStatus };
}

export async function getStatus(userId: string, id: string) {
  const [transaction] = await db
    .select()
    .from(paymentTransactions)
    .where(and(eq(paymentTransactions.id, id), eq(paymentTransactions.userId, userId)))
    .limit(1);

  if (!transaction) {
    throw new AppError(
      'Payment transaction not found',
      ErrorCodeStatus[ErrorCode.PAYMENT_NOT_FOUND],
      ErrorCode.PAYMENT_NOT_FOUND,
    );
  }

  return transaction;
}
