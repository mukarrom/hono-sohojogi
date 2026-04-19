import { eq, and, desc, sql, count } from 'drizzle-orm';
import { db } from '../../config/db';
import { wallets, walletLedger } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { LedgerCategory, LedgerDirection } from '../../shared/enums';

export async function getOrCreateWallet(userId: string) {
  const [existing] = await db
    .select()
    .from(wallets)
    .where(eq(wallets.userId, userId))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [wallet] = await db
    .insert(wallets)
    .values({
      userId,
      balance: 0,
      currency: 'BDT',
    })
    .returning();

  logger.info(`Wallet created for user ${userId}`);
  return wallet;
}

export async function getBalance(userId: string) {
  const wallet = await getOrCreateWallet(userId);
  return { balance: wallet.balance, currency: wallet.currency };
}

export async function getLedger(userId: string, page: number = 1, limit: number = 20) {
  const wallet = await getOrCreateWallet(userId);
  const offset = (page - 1) * limit;

  const [entries, [totalResult]] = await Promise.all([
    db
      .select()
      .from(walletLedger)
      .where(eq(walletLedger.walletId, wallet.id))
      .orderBy(desc(walletLedger.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(walletLedger)
      .where(eq(walletLedger.walletId, wallet.id)),
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: entries,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function credit(
  userId: string,
  amount: number,
  category: LedgerCategory,
  description: string,
  idempotencyKey: string,
  bookingId?: string,
) {
  const wallet = await getOrCreateWallet(userId);

  // Idempotency check
  const [existingEntry] = await db
    .select()
    .from(walletLedger)
    .where(
      and(
        eq(walletLedger.walletId, wallet.id),
        eq(walletLedger.idempotencyKey, idempotencyKey),
      ),
    )
    .limit(1);

  if (existingEntry) {
    logger.info(`Duplicate credit detected: ${idempotencyKey}`);
    return existingEntry;
  }

  const newBalance = wallet.balance + amount;

  // Update wallet balance
  await db
    .update(wallets)
    .set({ balance: newBalance, updatedAt: new Date() })
    .where(eq(wallets.id, wallet.id));

  // Insert ledger entry
  const [entry] = await db
    .insert(walletLedger)
    .values({
      walletId: wallet.id,
      bookingId: bookingId ?? null,
      amount,
      direction: LedgerDirection.CREDIT,
      category,
      description,
      idempotencyKey,
      balanceAfter: newBalance,
    })
    .returning();

  logger.info(`Wallet credited: ${wallet.id}, amount: ${amount}, key: ${idempotencyKey}`);

  return entry;
}

export async function debit(
  userId: string,
  amount: number,
  category: LedgerCategory,
  description: string,
  idempotencyKey: string,
  bookingId?: string,
) {
  const wallet = await getOrCreateWallet(userId);

  // Idempotency check
  const [existingEntry] = await db
    .select()
    .from(walletLedger)
    .where(
      and(
        eq(walletLedger.walletId, wallet.id),
        eq(walletLedger.idempotencyKey, idempotencyKey),
      ),
    )
    .limit(1);

  if (existingEntry) {
    logger.info(`Duplicate debit detected: ${idempotencyKey}`);
    return existingEntry;
  }

  // Check sufficient balance
  if (wallet.balance < amount) {
    throw new AppError(
      'Insufficient wallet balance',
      ErrorCodeStatus[ErrorCode.INSUFFICIENT_BALANCE],
      ErrorCode.INSUFFICIENT_BALANCE,
    );
  }

  const newBalance = wallet.balance - amount;

  // Update wallet balance
  await db
    .update(wallets)
    .set({ balance: newBalance, updatedAt: new Date() })
    .where(eq(wallets.id, wallet.id));

  // Insert ledger entry
  const [entry] = await db
    .insert(walletLedger)
    .values({
      walletId: wallet.id,
      bookingId: bookingId ?? null,
      amount,
      direction: LedgerDirection.DEBIT,
      category,
      description,
      idempotencyKey,
      balanceAfter: newBalance,
    })
    .returning();

  logger.info(`Wallet debited: ${wallet.id}, amount: ${amount}, key: ${idempotencyKey}`);

  return entry;
}
