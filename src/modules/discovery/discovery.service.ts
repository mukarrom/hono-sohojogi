import { db } from '../../config/db';
import {
  providerProfiles,
  providerServices,
  providerSchedules,
  providerLocations,
  serviceCategories,
  users,
} from '../../db/schema';
import { eq, and, sql, count } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';

// ── Search Providers ───────────────────────────────────────────

export async function searchProviders(query: {
  categoryId?: string;
  longitude: number;
  latitude: number;
  radiusKm?: number;
  page?: number;
  limit?: number;
}) {
  const { longitude, latitude } = query;
  const radiusKm = query.radiusKm ?? 20;
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const offset = (page - 1) * limit;

  // Haversine distance formula (in miles converted to km via 6371)
  const distanceExpr = sql<number>`(
    6371 * acos(
      cos(radians(${latitude}))
      * cos(radians(${providerProfiles.serviceAreaLatitude}))
      * cos(radians(${providerProfiles.serviceAreaLongitude}) - radians(${longitude}))
      + sin(radians(${latitude}))
      * sin(radians(${providerProfiles.serviceAreaLatitude}))
    )
  )`;

  // Base conditions: available, approved, has coordinates
  const baseConditions = and(
    eq(providerProfiles.isAvailable, true),
    eq(providerProfiles.approvalStatus, 'APPROVED'),
    sql`${providerProfiles.serviceAreaLatitude} IS NOT NULL`,
    sql`${providerProfiles.serviceAreaLongitude} IS NOT NULL`,
    sql`${distanceExpr} <= ${radiusKm}`,
  );

  // If categoryId filter is provided, join with providerServices
  if (query.categoryId) {
    const [items, [totalResult]] = await Promise.all([
      db
        .selectDistinctOn([providerProfiles.id], {
          id: providerProfiles.id,
          userId: providerProfiles.userId,
          fullName: providerProfiles.fullName,
          sohojogiId: providerProfiles.sohojogiId,
          bio: providerProfiles.bio,
          serviceAreaDisplayAddress: providerProfiles.serviceAreaDisplayAddress,
          avgRating: providerProfiles.avgRating,
          totalRatings: providerProfiles.totalRatings,
          totalCompleted: providerProfiles.totalCompleted,
          distance: distanceExpr.as('distance'),
        })
        .from(providerProfiles)
        .innerJoin(
          providerServices,
          and(
            eq(providerServices.providerId, providerProfiles.id),
            eq(providerServices.categoryId, query.categoryId),
            eq(providerServices.isActive, true),
            eq(providerServices.isDeleted, false),
          ),
        )
        .where(baseConditions)
        .orderBy(providerProfiles.id, sql`${distanceExpr} ASC`)
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`count(DISTINCT ${providerProfiles.id})` })
        .from(providerProfiles)
        .innerJoin(
          providerServices,
          and(
            eq(providerServices.providerId, providerProfiles.id),
            eq(providerServices.categoryId, query.categoryId),
            eq(providerServices.isActive, true),
            eq(providerServices.isDeleted, false),
          ),
        )
        .where(baseConditions),
    ]);

    const total = Number(totalResult?.total ?? 0);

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

  // No category filter
  const [items, [totalResult]] = await Promise.all([
    db
      .select({
        id: providerProfiles.id,
        userId: providerProfiles.userId,
        fullName: providerProfiles.fullName,
        sohojogiId: providerProfiles.sohojogiId,
        bio: providerProfiles.bio,
        serviceAreaDisplayAddress: providerProfiles.serviceAreaDisplayAddress,
        avgRating: providerProfiles.avgRating,
        totalRatings: providerProfiles.totalRatings,
        totalCompleted: providerProfiles.totalCompleted,
        distance: distanceExpr.as('distance'),
      })
      .from(providerProfiles)
      .where(baseConditions)
      .orderBy(sql`${distanceExpr} ASC`)
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(providerProfiles)
      .where(baseConditions),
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

// ── Get Provider Detail ────────────────────────────────────────

export async function getProviderDetail(id: string) {
  const [provider] = await db
    .select({
      id: providerProfiles.id,
      userId: providerProfiles.userId,
      fullName: providerProfiles.fullName,
      sohojogiId: providerProfiles.sohojogiId,
      email: providerProfiles.email,
      bio: providerProfiles.bio,
      address: providerProfiles.address,
      serviceAreaDisplayAddress: providerProfiles.serviceAreaDisplayAddress,
      serviceAreaMode: providerProfiles.serviceAreaMode,
      serviceAreaRadiusKm: providerProfiles.serviceAreaRadiusKm,
      isAvailable: providerProfiles.isAvailable,
      avgRating: providerProfiles.avgRating,
      totalRatings: providerProfiles.totalRatings,
      totalCompleted: providerProfiles.totalCompleted,
      paymentMethods: providerProfiles.paymentMethods,
      createdAt: providerProfiles.createdAt,
    })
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

  // Fetch services
  const services = await db
    .select({
      id: providerServices.id,
      categoryId: providerServices.categoryId,
      serviceTemplateId: providerServices.serviceTemplateId,
      description: providerServices.description,
      includes: providerServices.includes,
      excludes: providerServices.excludes,
      wagesType: providerServices.wagesType,
      rate: providerServices.rate,
      isActive: providerServices.isActive,
      categoryName: serviceCategories.name,
      categoryIcon: serviceCategories.icon,
    })
    .from(providerServices)
    .leftJoin(serviceCategories, eq(providerServices.categoryId, serviceCategories.id))
    .where(
      and(
        eq(providerServices.providerId, id),
        eq(providerServices.isActive, true),
        eq(providerServices.isDeleted, false),
      ),
    );

  // Fetch schedule
  const schedule = await db
    .select()
    .from(providerSchedules)
    .where(eq(providerSchedules.providerId, id))
    .orderBy(providerSchedules.weekday);

  // Fetch user avatar
  const [user] = await db
    .select({ avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.id, provider.userId))
    .limit(1);

  return {
    ...provider,
    avatarUrl: user?.avatarUrl ?? '',
    services,
    schedule,
  };
}
