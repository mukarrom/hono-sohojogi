import { db } from '../../config/db';
import {
  providerProfiles,
  providerServices,
  serviceCategories,
  serviceTemplates,
} from '../../db/schema';
import { eq, and, desc, sql, count } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';

// ════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════

async function findProviderByUserId(userId: string) {
  const [profile] = await db
    .select()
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

  return profile;
}

// ════════════════════════════════════════════════════════════
// Create
// ════════════════════════════════════════════════════════════

export async function create(
  userId: string,
  data: {
    categoryId: string;
    serviceTemplateId: string;
    wagesType: string;
    rate: number;
    description?: string;
    includes?: string[];
    excludes?: string[];
    whyUse?: string[];
  },
) {
  const provider = await findProviderByUserId(userId);

  // Verify category exists
  const [category] = await db
    .select()
    .from(serviceCategories)
    .where(eq(serviceCategories.id, data.categoryId))
    .limit(1);

  if (!category) {
    throw new AppError(
      'Service category not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // Verify service template exists and belongs to the category
  const [template] = await db
    .select()
    .from(serviceTemplates)
    .where(
      and(
        eq(serviceTemplates.id, data.serviceTemplateId),
        eq(serviceTemplates.categoryId, data.categoryId),
      ),
    )
    .limit(1);

  if (!template) {
    throw new AppError(
      'Service template not found or does not belong to the specified category',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const [service] = await db
    .insert(providerServices)
    .values({
      providerId: provider.id,
      categoryId: data.categoryId,
      serviceTemplateId: data.serviceTemplateId,
      wagesType: data.wagesType as 'PER_HOUR' | 'PER_DAY' | 'FIXED_PRICE',
      rate: data.rate,
      description: data.description ?? '',
      includes: data.includes ?? [],
      excludes: data.excludes ?? [],
      whyUse: data.whyUse ?? [],
    })
    .returning();

  logger.info(`Provider service created: id=${service!.id}, provider=${provider.id}`);
  return service;
}

// ════════════════════════════════════════════════════════════
// List Mine
// ════════════════════════════════════════════════════════════

export async function listMine(
  userId: string,
  query: { page?: number; limit?: number; categoryId?: string },
) {
  const provider = await findProviderByUserId(userId);

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const offset = (page - 1) * limit;

  const conditions = [
    eq(providerServices.providerId, provider.id),
    eq(providerServices.isDeleted, false),
  ];

  if (query.categoryId) {
    conditions.push(eq(providerServices.categoryId, query.categoryId));
  }

  const whereClause = and(...conditions);

  const [services, [totalResult]] = await Promise.all([
    db
      .select()
      .from(providerServices)
      .where(whereClause)
      .orderBy(desc(providerServices.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(providerServices)
      .where(whereClause),
  ]);

  const total = totalResult?.total ?? 0;

  return {
    services,
    meta: {
      totalDocuments: total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

// ════════════════════════════════════════════════════════════
// List All (public / admin)
// ════════════════════════════════════════════════════════════

export async function listAll(query: {
  page?: number;
  limit?: number;
  providerId?: string;
  categoryId?: string;
}) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const offset = (page - 1) * limit;

  const conditions = [
    eq(providerServices.isActive, true),
    eq(providerServices.isDeleted, false),
  ];

  if (query.providerId) {
    conditions.push(eq(providerServices.providerId, query.providerId));
  }
  if (query.categoryId) {
    conditions.push(eq(providerServices.categoryId, query.categoryId));
  }

  const whereClause = and(...conditions);

  const [services, [totalResult]] = await Promise.all([
    db
      .select({
        service: providerServices,
        category: serviceCategories,
        template: serviceTemplates,
      })
      .from(providerServices)
      .leftJoin(serviceCategories, eq(providerServices.categoryId, serviceCategories.id))
      .leftJoin(serviceTemplates, eq(providerServices.serviceTemplateId, serviceTemplates.id))
      .where(whereClause)
      .orderBy(desc(providerServices.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(providerServices)
      .where(whereClause),
  ]);

  const total = totalResult?.total ?? 0;

  return {
    services,
    meta: {
      totalDocuments: total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

// ════════════════════════════════════════════════════════════
// Get by ID
// ════════════════════════════════════════════════════════════

export async function getById(serviceId: string) {
  const [service] = await db
    .select({
      service: providerServices,
      category: serviceCategories,
      template: serviceTemplates,
    })
    .from(providerServices)
    .leftJoin(serviceCategories, eq(providerServices.categoryId, serviceCategories.id))
    .leftJoin(serviceTemplates, eq(providerServices.serviceTemplateId, serviceTemplates.id))
    .where(
      and(
        eq(providerServices.id, serviceId),
        eq(providerServices.isDeleted, false),
      ),
    )
    .limit(1);

  if (!service) {
    throw new AppError(
      'Provider service not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return service;
}

// ════════════════════════════════════════════════════════════
// Update
// ════════════════════════════════════════════════════════════

export async function update(
  userId: string,
  serviceId: string,
  data: {
    categoryId?: string;
    serviceTemplateId?: string;
    wagesType?: string;
    rate?: number;
    description?: string;
    includes?: string[];
    excludes?: string[];
    whyUse?: string[];
    isActive?: boolean;
  },
) {
  const provider = await findProviderByUserId(userId);

  const [existing] = await db
    .select()
    .from(providerServices)
    .where(
      and(
        eq(providerServices.id, serviceId),
        eq(providerServices.isDeleted, false),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError(
      'Provider service not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  if (existing.providerId !== provider.id) {
    throw new AppError(
      'You do not have permission to update this service',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  // Build update payload, only including defined fields
  const updatePayload: Record<string, unknown> = { updatedAt: new Date() };
  if (data.categoryId !== undefined) updatePayload.categoryId = data.categoryId;
  if (data.serviceTemplateId !== undefined) updatePayload.serviceTemplateId = data.serviceTemplateId;
  if (data.wagesType !== undefined) updatePayload.wagesType = data.wagesType;
  if (data.rate !== undefined) updatePayload.rate = data.rate;
  if (data.description !== undefined) updatePayload.description = data.description;
  if (data.includes !== undefined) updatePayload.includes = data.includes;
  if (data.excludes !== undefined) updatePayload.excludes = data.excludes;
  if (data.whyUse !== undefined) updatePayload.whyUse = data.whyUse;
  if (data.isActive !== undefined) updatePayload.isActive = data.isActive;

  const [updated] = await db
    .update(providerServices)
    .set(updatePayload)
    .where(eq(providerServices.id, serviceId))
    .returning();

  return updated;
}

// ════════════════════════════════════════════════════════════
// Soft Delete
// ════════════════════════════════════════════════════════════

export async function softDelete(userId: string, serviceId: string) {
  const provider = await findProviderByUserId(userId);

  const [existing] = await db
    .select()
    .from(providerServices)
    .where(
      and(
        eq(providerServices.id, serviceId),
        eq(providerServices.isDeleted, false),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError(
      'Provider service not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  if (existing.providerId !== provider.id) {
    throw new AppError(
      'You do not have permission to delete this service',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  const [deleted] = await db
    .update(providerServices)
    .set({ isDeleted: true, isActive: false, updatedAt: new Date() })
    .where(eq(providerServices.id, serviceId))
    .returning();

  logger.info(`Provider service soft-deleted: id=${serviceId}, provider=${provider.id}`);
  return deleted;
}
