import { eq, and, desc } from 'drizzle-orm';
import { db } from '../../config/db';
import { vouchers } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { VoucherStatus, LedgerCategory } from '../../shared/enums';
import * as walletService from '../wallet/wallet.service';

export async function list(userId: string) {
  const result = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.userId, userId))
    .orderBy(desc(vouchers.createdAt));

  return result;
}

export async function apply(userId: string, code: string) {
  // Find voucher by code
  const [voucher] = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.code, code))
    .limit(1);

  if (!voucher) {
    throw new AppError(
      'Voucher not found',
      ErrorCodeStatus[ErrorCode.VOUCHER_NOT_FOUND],
      ErrorCode.VOUCHER_NOT_FOUND,
    );
  }

  // Verify belongs to user
  if (voucher.userId !== userId) {
    throw new AppError(
      'Voucher not found',
      ErrorCodeStatus[ErrorCode.VOUCHER_NOT_FOUND],
      ErrorCode.VOUCHER_NOT_FOUND,
    );
  }

  // Check status
  if (voucher.status === VoucherStatus.USED) {
    throw new AppError(
      'Voucher has already been used',
      ErrorCodeStatus[ErrorCode.VOUCHER_ALREADY_USED],
      ErrorCode.VOUCHER_ALREADY_USED,
    );
  }

  // Check expiry
  if (new Date() > voucher.expiresAt) {
    // Mark as expired if not already
    if (voucher.status !== VoucherStatus.EXPIRED) {
      await db
        .update(vouchers)
        .set({ status: VoucherStatus.EXPIRED, updatedAt: new Date() })
        .where(eq(vouchers.id, voucher.id));
    }

    throw new AppError(
      'Voucher has expired',
      ErrorCodeStatus[ErrorCode.VOUCHER_EXPIRED],
      ErrorCode.VOUCHER_EXPIRED,
    );
  }

  if (voucher.status !== VoucherStatus.ACTIVE) {
    throw new AppError(
      'Voucher is not active',
      ErrorCodeStatus[ErrorCode.VOUCHER_NOT_FOUND],
      ErrorCode.VOUCHER_NOT_FOUND,
    );
  }

  // Mark voucher as USED
  const [updatedVoucher] = await db
    .update(vouchers)
    .set({
      status: VoucherStatus.USED,
      usedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(vouchers.id, voucher.id))
    .returning();

  // Credit wallet
  const idempotencyKey = `voucher_${voucher.id}`;
  await walletService.credit(
    userId,
    voucher.amount,
    LedgerCategory.VOUCHER_CREDIT,
    `Voucher applied: ${voucher.code}`,
    idempotencyKey,
  );

  logger.info(`Voucher ${voucher.code} applied by user ${userId}, amount: ${voucher.amount}`);

  return updatedVoucher;
}
