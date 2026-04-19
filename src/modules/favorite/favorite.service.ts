import { db } from '../../config/db';
import { favorites, providerProfiles, users } from '../../db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';

// ── Add Favorite ───────────────────────────────────────────────

export async function addFavorite(userId: string, providerId: string) {
  // Verify provider user exists
  const [providerUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, providerId))
    .limit(1);

  if (!providerUser) {
    throw new AppError(
      'Provider not found',
      ErrorCodeStatus[ErrorCode.PROVIDER_NOT_FOUND],
      ErrorCode.PROVIDER_NOT_FOUND,
    );
  }

  // Check for duplicate
  const [existing] = await db
    .select()
    .from(favorites)
    .where(
      and(
        eq(favorites.customerId, userId),
        eq(favorites.providerId, providerId),
      ),
    )
    .limit(1);

  if (existing) {
    throw new AppError(
      'Provider is already in your favorites',
      ErrorCodeStatus[ErrorCode.ALREADY_EXISTS],
      ErrorCode.ALREADY_EXISTS,
    );
  }

  const [favorite] = await db
    .insert(favorites)
    .values({
      customerId: userId,
      providerId,
    })
    .returning();

  return favorite;
}

// ── Remove Favorite ────────────────────────────────────────────

export async function removeFavorite(userId: string, providerId: string) {
  const [existing] = await db
    .select()
    .from(favorites)
    .where(
      and(
        eq(favorites.customerId, userId),
        eq(favorites.providerId, providerId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError(
      'Favorite not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  await db
    .delete(favorites)
    .where(
      and(
        eq(favorites.customerId, userId),
        eq(favorites.providerId, providerId),
      ),
    );
}

// ── List Favorites ─────────────────────────────────────────────

export async function listFavorites(userId: string) {
  const items = await db
    .select({
      id: favorites.id,
      providerId: favorites.providerId,
      createdAt: favorites.createdAt,
      // Provider info via users table (providerId references users.id)
      providerName: users.fullName,
      providerAvatar: users.avatarUrl,
      providerMobile: users.mobile,
    })
    .from(favorites)
    .leftJoin(users, eq(favorites.providerId, users.id))
    .where(eq(favorites.customerId, userId))
    .orderBy(desc(favorites.createdAt));

  return items;
}

// ── Check Favorite ─────────────────────────────────────────────

export async function checkFavorite(
  userId: string,
  providerId: string,
): Promise<boolean> {
  const [existing] = await db
    .select({ id: favorites.id })
    .from(favorites)
    .where(
      and(
        eq(favorites.customerId, userId),
        eq(favorites.providerId, providerId),
      ),
    )
    .limit(1);

  return !!existing;
}
