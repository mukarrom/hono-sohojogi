import { db } from '../../config/db';
import {
  cartItems,
  providerServices,
  providerProfiles,
  serviceCategories,
} from '../../db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';

// ── Add Item ───────────────────────────────────────────────────

export async function addItem(
  userId: string,
  data: { serviceId: string; quantity: number },
) {
  // 1. Find the provider service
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

  // 2. Upsert cart item (handle duplicate serviceId for same customer)
  const [existing] = await db
    .select()
    .from(cartItems)
    .where(
      and(
        eq(cartItems.customerId, userId),
        eq(cartItems.serviceId, data.serviceId),
      ),
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(cartItems)
      .set({
        quantity: data.quantity,
        rate: providerService.rate,
        wagesType: providerService.wagesType,
        updatedAt: new Date(),
      })
      .where(eq(cartItems.id, existing.id))
      .returning();

    return updated;
  }

  const [item] = await db
    .insert(cartItems)
    .values({
      customerId: userId,
      serviceId: providerService.id,
      providerId: providerService.providerId,
      categoryId: providerService.categoryId,
      wagesType: providerService.wagesType,
      rate: providerService.rate,
      quantity: data.quantity,
    })
    .returning();

  return item;
}

// ── List Items ─────────────────────────────────────────────────

export async function listItems(userId: string) {
  const items = await db
    .select({
      id: cartItems.id,
      serviceId: cartItems.serviceId,
      providerId: cartItems.providerId,
      categoryId: cartItems.categoryId,
      wagesType: cartItems.wagesType,
      rate: cartItems.rate,
      quantity: cartItems.quantity,
      createdAt: cartItems.createdAt,
      updatedAt: cartItems.updatedAt,
      // Provider info
      providerName: providerProfiles.fullName,
      providerAvatar: providerProfiles.sohojogiId,
      // Category info
      categoryName: serviceCategories.name,
      categoryIcon: serviceCategories.icon,
    })
    .from(cartItems)
    .leftJoin(providerProfiles, eq(cartItems.providerId, providerProfiles.id))
    .leftJoin(serviceCategories, eq(cartItems.categoryId, serviceCategories.id))
    .where(eq(cartItems.customerId, userId))
    .orderBy(desc(cartItems.createdAt));

  return items;
}

// ── Update Item ────────────────────────────────────────────────

export async function updateItem(
  userId: string,
  itemId: string,
  quantity: number,
) {
  const [item] = await db
    .select()
    .from(cartItems)
    .where(
      and(eq(cartItems.id, itemId), eq(cartItems.customerId, userId)),
    )
    .limit(1);

  if (!item) {
    throw new AppError(
      'Cart item not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(cartItems)
    .set({ quantity, updatedAt: new Date() })
    .where(eq(cartItems.id, itemId))
    .returning();

  return updated;
}

// ── Remove Item ────────────────────────────────────────────────

export async function removeItem(userId: string, itemId: string) {
  const [item] = await db
    .select()
    .from(cartItems)
    .where(
      and(eq(cartItems.id, itemId), eq(cartItems.customerId, userId)),
    )
    .limit(1);

  if (!item) {
    throw new AppError(
      'Cart item not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  await db.delete(cartItems).where(eq(cartItems.id, itemId));
}

// ── Clear Cart ─────────────────────────────────────────────────

export async function clearCart(userId: string) {
  await db.delete(cartItems).where(eq(cartItems.customerId, userId));
}
