import { db } from '../../config/db';
import {
  serviceTemplates,
  serviceTemplateRequests,
  serviceCategories,
  users,
} from '../../db/schema';
import { eq, and, desc, sql, count, ne, asc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { processAndUploadServiceTemplateImage } from '../../shared/utils';
import { CategoryRequestStatus, WagesType } from '../../shared/enums';

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Check that a template title is unique within a category (case-insensitive).
 */
async function ensureUniqueTitleInCategory(
  categoryId: string,
  title: string,
  excludeId?: string,
): Promise<void> {
  const normalizedTitle = title.trim().toLowerCase();

  const conditions = [
    eq(serviceTemplates.categoryId, categoryId),
    sql`LOWER(${serviceTemplates.title}) = ${normalizedTitle}`,
    eq(serviceTemplates.isActive, true),
  ];

  if (excludeId) {
    conditions.push(ne(serviceTemplates.id, excludeId));
  }

  const existing = await db
    .select({ id: serviceTemplates.id })
    .from(serviceTemplates)
    .where(and(...conditions))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (existing) {
    throw new AppError(
      'A service template with this title already exists in the selected category',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }
}

/**
 * Validate that a category exists and is active.
 */
async function validateCategoryExists(categoryId: string) {
  const category = await db
    .select({ id: serviceCategories.id })
    .from(serviceCategories)
    .where(
      and(eq(serviceCategories.id, categoryId), eq(serviceCategories.isActive, true)),
    )
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!category) {
    throw new AppError(
      'Category not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return category;
}

// ── CRUD ─────────────────────────────────────────────────────────────────────

/**
 * Create a new service template (admin).
 */
export async function create(
  data: {
    categoryId: string;
    title: string;
    subtitle?: string;
    defaultWagesType: string;
    sortOrder?: number;
  },
  imageBuffer?: Buffer,
) {
  await validateCategoryExists(data.categoryId);

  let image: string | undefined;
  if (imageBuffer) {
    image = await processAndUploadServiceTemplateImage(imageBuffer);
  }

  const [template] = await db
    .insert(serviceTemplates)
    .values({
      categoryId: data.categoryId,
      title: data.title.trim(),
      subtitle: data.subtitle,
      defaultWagesType: data.defaultWagesType as 'PER_HOUR' | 'PER_DAY' | 'FIXED_PRICE',
      sortOrder: data.sortOrder,
      ...(image && { image }),
    })
    .returning();

  return template;
}

/**
 * Update a service template (admin).
 */
export async function update(
  templateId: string,
  data: {
    categoryId?: string;
    title?: string;
    subtitle?: string;
    defaultWagesType?: string;
    isActive?: boolean;
    sortOrder?: number;
  },
  imageBuffer?: Buffer,
) {
  const template = await db
    .select()
    .from(serviceTemplates)
    .where(eq(serviceTemplates.id, templateId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!template) {
    throw new AppError(
      'Service template not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // If changing category, validate it exists
  if (data.categoryId && data.categoryId !== template.categoryId) {
    await validateCategoryExists(data.categoryId);
  }

  const updatePayload: Record<string, unknown> = { updatedAt: new Date() };

  if (data.categoryId !== undefined) updatePayload.categoryId = data.categoryId;
  if (data.title !== undefined) updatePayload.title = data.title.trim();
  if (data.subtitle !== undefined) updatePayload.subtitle = data.subtitle;
  if (data.defaultWagesType !== undefined) updatePayload.defaultWagesType = data.defaultWagesType;
  if (data.isActive !== undefined) updatePayload.isActive = data.isActive;
  if (data.sortOrder !== undefined) updatePayload.sortOrder = data.sortOrder;

  if (imageBuffer) {
    const imageUrl = await processAndUploadServiceTemplateImage(
      imageBuffer,
      template.image || undefined,
    );
    updatePayload.image = imageUrl;
  }

  const [updated] = await db
    .update(serviceTemplates)
    .set(updatePayload)
    .where(eq(serviceTemplates.id, templateId))
    .returning();

  return updated;
}

/**
 * List active service templates for a category (public).
 */
export async function listByCategory(
  categoryId: string,
  page = 1,
  limit = 50,
) {
  const offset = (page - 1) * limit;

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(serviceTemplates)
      .where(
        and(
          eq(serviceTemplates.categoryId, categoryId),
          eq(serviceTemplates.isActive, true),
        ),
      )
      .orderBy(asc(serviceTemplates.sortOrder), asc(serviceTemplates.title))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(serviceTemplates)
      .where(
        and(
          eq(serviceTemplates.categoryId, categoryId),
          eq(serviceTemplates.isActive, true),
        ),
      )
      .then((r) => r[0]?.total ?? 0),
  ]);

  return {
    templates: rows,
    meta: {
      totalDocuments: totalResult,
      totalPages: Math.ceil(totalResult / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

/**
 * List all service templates (admin — includes inactive).
 */
export async function listAll() {
  return db
    .select({
      id: serviceTemplates.id,
      categoryId: serviceTemplates.categoryId,
      title: serviceTemplates.title,
      subtitle: serviceTemplates.subtitle,
      image: serviceTemplates.image,
      defaultWagesType: serviceTemplates.defaultWagesType,
      isActive: serviceTemplates.isActive,
      sortOrder: serviceTemplates.sortOrder,
      createdAt: serviceTemplates.createdAt,
      updatedAt: serviceTemplates.updatedAt,
      category: {
        id: serviceCategories.id,
        name: serviceCategories.name,
        slug: serviceCategories.slug,
      },
    })
    .from(serviceTemplates)
    .innerJoin(serviceCategories, eq(serviceTemplates.categoryId, serviceCategories.id))
    .orderBy(asc(serviceTemplates.sortOrder), asc(serviceTemplates.title));
}

/**
 * Get a single service template by ID.
 */
export async function getById(templateId: string) {
  const template = await db
    .select({
      id: serviceTemplates.id,
      categoryId: serviceTemplates.categoryId,
      title: serviceTemplates.title,
      subtitle: serviceTemplates.subtitle,
      image: serviceTemplates.image,
      defaultWagesType: serviceTemplates.defaultWagesType,
      isActive: serviceTemplates.isActive,
      sortOrder: serviceTemplates.sortOrder,
      createdAt: serviceTemplates.createdAt,
      updatedAt: serviceTemplates.updatedAt,
      category: {
        id: serviceCategories.id,
        name: serviceCategories.name,
        slug: serviceCategories.slug,
      },
    })
    .from(serviceTemplates)
    .innerJoin(serviceCategories, eq(serviceTemplates.categoryId, serviceCategories.id))
    .where(eq(serviceTemplates.id, templateId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!template) {
    throw new AppError(
      'Service template not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  return template;
}

/**
 * Soft delete a service template (admin — sets isActive = false).
 */
export async function softDelete(templateId: string) {
  const template = await db
    .select({ id: serviceTemplates.id })
    .from(serviceTemplates)
    .where(eq(serviceTemplates.id, templateId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!template) {
    throw new AppError(
      'Service template not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(serviceTemplates)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(serviceTemplates.id, templateId))
    .returning();

  return updated;
}

// ── Template Requests ────────────────────────────────────────────────────────

/**
 * Submit a service template request (customer / provider).
 */
export async function requestTemplate(
  userId: string,
  data: {
    categoryId: string;
    title: string;
    subtitle?: string;
  },
  imageBuffer?: Buffer,
) {
  const normalizedTitle = data.title.trim();

  await validateCategoryExists(data.categoryId);
  await ensureUniqueTitleInCategory(data.categoryId, normalizedTitle);

  // Check for existing pending request with the same title from this user
  const existingPending = await db
    .select({ id: serviceTemplateRequests.id })
    .from(serviceTemplateRequests)
    .where(
      and(
        eq(serviceTemplateRequests.requestedBy, userId),
        eq(serviceTemplateRequests.categoryId, data.categoryId),
        eq(serviceTemplateRequests.status, 'PENDING'),
        sql`LOWER(${serviceTemplateRequests.title}) = ${normalizedTitle.toLowerCase()}`,
      ),
    )
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (existingPending) {
    throw new AppError(
      'A pending service template request for this title already exists',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }

  let imageUrl: string | undefined;
  if (imageBuffer) {
    imageUrl = await processAndUploadServiceTemplateImage(imageBuffer);
  }

  const [request] = await db
    .insert(serviceTemplateRequests)
    .values({
      requestedBy: userId,
      categoryId: data.categoryId,
      title: normalizedTitle,
      subtitle: data.subtitle,
      ...(imageUrl && { imageUrl }),
    })
    .returning();

  return request;
}

/**
 * List service template requests (admin). Supports status, categoryId filters and pagination.
 */
export async function listRequests(query: {
  status?: string;
  categoryId?: string;
  page?: string;
  limit?: string;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const offset = (page - 1) * limit;

  const conditions = [];

  if (query.status) {
    conditions.push(
      eq(
        serviceTemplateRequests.status,
        query.status as 'PENDING' | 'APPROVED' | 'REJECTED',
      ),
    );
  }

  if (query.categoryId) {
    conditions.push(eq(serviceTemplateRequests.categoryId, query.categoryId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: serviceTemplateRequests.id,
        requestedBy: serviceTemplateRequests.requestedBy,
        categoryId: serviceTemplateRequests.categoryId,
        title: serviceTemplateRequests.title,
        subtitle: serviceTemplateRequests.subtitle,
        imageUrl: serviceTemplateRequests.imageUrl,
        status: serviceTemplateRequests.status,
        adminNote: serviceTemplateRequests.adminNote,
        reviewedBy: serviceTemplateRequests.reviewedBy,
        reviewedAt: serviceTemplateRequests.reviewedAt,
        createdTemplateId: serviceTemplateRequests.createdTemplateId,
        createdAt: serviceTemplateRequests.createdAt,
        updatedAt: serviceTemplateRequests.updatedAt,
        requester: {
          id: users.id,
          mobile: users.mobile,
          role: users.role,
        },
        category: {
          id: serviceCategories.id,
          name: serviceCategories.name,
          slug: serviceCategories.slug,
        },
      })
      .from(serviceTemplateRequests)
      .innerJoin(users, eq(serviceTemplateRequests.requestedBy, users.id))
      .innerJoin(
        serviceCategories,
        eq(serviceTemplateRequests.categoryId, serviceCategories.id),
      )
      .where(whereClause)
      .orderBy(desc(serviceTemplateRequests.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(serviceTemplateRequests)
      .where(whereClause)
      .then((r) => r[0]?.total ?? 0),
  ]);

  return {
    requests: rows,
    meta: {
      totalDocuments: totalResult,
      totalPages: Math.ceil(totalResult / limit),
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

/**
 * Review (approve/reject) a service template request (admin).
 * On approval, a new service template is automatically created and linked.
 */
export async function reviewRequest(
  adminId: string,
  requestId: string,
  action: 'APPROVED' | 'REJECTED',
  data?: { adminNote?: string },
  imageBuffer?: Buffer,
) {
  const request = await db
    .select()
    .from(serviceTemplateRequests)
    .where(eq(serviceTemplateRequests.id, requestId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!request) {
    throw new AppError(
      'Service template request not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  if (request.status !== 'PENDING') {
    throw new AppError(
      'Only pending service template requests can be reviewed',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }

  const updatePayload: Record<string, unknown> = {
    status: action,
    reviewedBy: adminId,
    reviewedAt: new Date(),
    updatedAt: new Date(),
  };

  if (data?.adminNote !== undefined) {
    updatePayload.adminNote = data.adminNote;
  }

  if (action === CategoryRequestStatus.APPROVED) {
    // Validate category still exists and is active
    await validateCategoryExists(request.categoryId);

    // Ensure title is still unique
    await ensureUniqueTitleInCategory(request.categoryId, request.title);

    // Handle image: use uploaded image, or fall back to request's image
    let approvalImage: string | undefined;
    if (imageBuffer) {
      approvalImage = await processAndUploadServiceTemplateImage(imageBuffer);
    }

    const selectedImage = approvalImage || request.imageUrl;

    // Create the template
    const [newTemplate] = await db
      .insert(serviceTemplates)
      .values({
        categoryId: request.categoryId,
        title: request.title,
        subtitle: request.subtitle || '',
        defaultWagesType: WagesType.PER_HOUR,
        ...(selectedImage && { image: selectedImage }),
      })
      .returning();

    updatePayload.createdTemplateId = newTemplate.id;
  }

  const [updatedRequest] = await db
    .update(serviceTemplateRequests)
    .set(updatePayload)
    .where(eq(serviceTemplateRequests.id, requestId))
    .returning();

  return updatedRequest;
}
