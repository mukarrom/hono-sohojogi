import { db } from '../../config/db';
import { serviceCategories, categoryRequests, serviceTemplates, users } from '../../db/schema';
import { eq, and, desc, sql, count, like, asc, ne } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { processAndUploadCategoryIcon } from '../../shared/utils';
import { CategoryRequestStatus, UserRole } from '../../shared/enums';

// ── Slug utility ─────────────────────────────────────────────────────────────

/**
 * Converts a string into a URL-safe slug.
 * e.g. "Home Cleaning!" -> "home-cleaning"
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Ensures a category name is unique among active categories.
 */
async function ensureUniqueActiveCategoryName(
  name: string,
  excludeId?: string,
): Promise<void> {
  const normalizedName = name.trim().toLowerCase();

  const conditions = [
    sql`LOWER(${serviceCategories.name}) = ${normalizedName}`,
    eq(serviceCategories.isActive, true),
  ];

  if (excludeId) {
    conditions.push(ne(serviceCategories.id, excludeId));
  }

  const existing = await db
    .select({ id: serviceCategories.id })
    .from(serviceCategories)
    .where(and(...conditions))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (existing) {
    throw new AppError(
      'Category name already exists',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }
}

const SLUG_MAX_ATTEMPTS = 500;

/**
 * Generates a unique slug for a category name.
 * If the base slug already exists, appends -2, -3, ... until unique.
 */
async function generateUniqueSlug(
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name);
  if (!base) {
    throw new AppError(
      'Category name must contain at least one letter or number',
      ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
      ErrorCode.VALIDATION_ERROR,
    );
  }

  for (let attempt = 0; attempt < SLUG_MAX_ATTEMPTS; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;

    const conditions = [eq(serviceCategories.slug, candidate)];
    if (excludeId) {
      conditions.push(ne(serviceCategories.id, excludeId));
    }

    const existing = await db
      .select({ id: serviceCategories.id })
      .from(serviceCategories)
      .where(and(...conditions))
      .limit(1)
      .then((rows) => rows[0] ?? null);

    if (!existing) return candidate;
  }

  throw new AppError(
    'Unable to generate unique category slug after multiple attempts',
    ErrorCodeStatus[ErrorCode.CONFLICT],
    ErrorCode.CONFLICT,
  );
}

// ── Category CRUD ────────────────────────────────────────────────────────────

/**
 * Create a new category (admin only). Slug is generated server-side from name.
 */
export async function create(
  data: {
    name: string;
    slug?: string;
    description?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  iconBuffer?: Buffer,
) {
  const normalizedName = data.name.trim();
  await ensureUniqueActiveCategoryName(normalizedName);

  const slug = data.slug?.trim() || (await generateUniqueSlug(normalizedName));

  let icon: string | undefined;
  if (iconBuffer) {
    icon = await processAndUploadCategoryIcon(iconBuffer);
  }

  const [category] = await db
    .insert(serviceCategories)
    .values({
      name: normalizedName,
      slug,
      description: data.description,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      ...(icon && { icon }),
    })
    .returning();

  return category;
}

/**
 * List active categories sorted by sortOrder (public).
 */
export async function list() {
  return db
    .select()
    .from(serviceCategories)
    .where(eq(serviceCategories.isActive, true))
    .orderBy(asc(serviceCategories.sortOrder), asc(serviceCategories.name));
}

/**
 * Get a single category by ID (public).
 */
export async function getById(categoryId: string) {
  const category = await db
    .select()
    .from(serviceCategories)
    .where(eq(serviceCategories.id, categoryId))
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

/**
 * Update a category (admin only). Re-generates slug if name changes.
 */
export async function update(
  categoryId: string,
  data: {
    name?: string;
    description?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  iconBuffer?: Buffer,
) {
  const category = await db
    .select()
    .from(serviceCategories)
    .where(eq(serviceCategories.id, categoryId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!category) {
    throw new AppError(
      'Category not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const updatePayload: Record<string, unknown> = { updatedAt: new Date() };

  if (data.name) {
    const normalizedName = data.name.trim();
    await ensureUniqueActiveCategoryName(normalizedName, categoryId);
    updatePayload.name = normalizedName;
    updatePayload.slug = await generateUniqueSlug(normalizedName, categoryId);
  }

  if (data.description !== undefined) updatePayload.description = data.description;
  if (data.sortOrder !== undefined) updatePayload.sortOrder = data.sortOrder;
  if (data.isActive !== undefined) updatePayload.isActive = data.isActive;

  if (iconBuffer) {
    const iconUrl = await processAndUploadCategoryIcon(
      iconBuffer,
      category.icon || undefined,
    );
    updatePayload.icon = iconUrl;
  }

  const [updated] = await db
    .update(serviceCategories)
    .set(updatePayload)
    .where(eq(serviceCategories.id, categoryId))
    .returning();

  return updated;
}

/**
 * Soft-delete a category (admin only — sets isActive = false).
 * Blocked if service templates are linked.
 */
export async function softDelete(categoryId: string) {
  const category = await db
    .select()
    .from(serviceCategories)
    .where(eq(serviceCategories.id, categoryId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!category) {
    throw new AppError(
      'Category not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // Check for linked templates
  const linkedCount = await db
    .select({ total: count() })
    .from(serviceTemplates)
    .where(
      and(
        eq(serviceTemplates.categoryId, categoryId),
        eq(serviceTemplates.isActive, true),
      ),
    )
    .then((r) => r[0]?.total ?? 0);

  if (linkedCount > 0) {
    throw new AppError(
      'Category cannot be deleted because one or more service templates are linked to it',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }

  const [updated] = await db
    .update(serviceCategories)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(serviceCategories.id, categoryId))
    .returning();

  return updated;
}

// ── Category Requests ────────────────────────────────────────────────────────

/**
 * Submit a category request (customer / provider).
 */
export async function requestCategory(
  userId: string,
  role: string,
  data: { name: string; description?: string },
) {
  const normalizedName = data.name.trim();
  await ensureUniqueActiveCategoryName(normalizedName);

  // Check for existing pending request with the same name from this user
  const existingPending = await db
    .select({ id: categoryRequests.id })
    .from(categoryRequests)
    .where(
      and(
        eq(categoryRequests.requestedBy, userId),
        eq(categoryRequests.status, 'PENDING'),
        sql`LOWER(${categoryRequests.name}) = ${normalizedName.toLowerCase()}`,
      ),
    )
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (existingPending) {
    throw new AppError(
      'A pending category request for this name already exists',
      ErrorCodeStatus[ErrorCode.CONFLICT],
      ErrorCode.CONFLICT,
    );
  }

  const [request] = await db
    .insert(categoryRequests)
    .values({
      requestedBy: userId,
      requesterRole: role as 'CUSTOMER' | 'PROVIDER',
      name: normalizedName,
      description: data.description,
    })
    .returning();

  return request;
}

/**
 * List category requests (admin only). Supports pagination and status filter.
 */
export async function listRequests(query: {
  status?: string;
  page?: string;
  limit?: string;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const offset = (page - 1) * limit;

  const conditions = [];
  if (query.status) {
    conditions.push(
      eq(categoryRequests.status, query.status as 'PENDING' | 'APPROVED' | 'REJECTED'),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: categoryRequests.id,
        requestedBy: categoryRequests.requestedBy,
        requesterRole: categoryRequests.requesterRole,
        name: categoryRequests.name,
        description: categoryRequests.description,
        status: categoryRequests.status,
        adminNote: categoryRequests.adminNote,
        reviewedBy: categoryRequests.reviewedBy,
        reviewedAt: categoryRequests.reviewedAt,
        createdCategoryId: categoryRequests.createdCategoryId,
        createdAt: categoryRequests.createdAt,
        updatedAt: categoryRequests.updatedAt,
        requester: {
          id: users.id,
          mobile: users.mobile,
          role: users.role,
        },
      })
      .from(categoryRequests)
      .innerJoin(users, eq(categoryRequests.requestedBy, users.id))
      .where(whereClause)
      .orderBy(desc(categoryRequests.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(categoryRequests)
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
 * Review (approve or reject) a category request (admin only).
 * On approval, a new category is automatically created and linked.
 */
export async function reviewRequest(
  adminId: string,
  requestId: string,
  action: 'APPROVED' | 'REJECTED',
  data?: { adminNote?: string; name?: string; slug?: string },
) {
  // Lock request — only PENDING can be reviewed
  const request = await db
    .select()
    .from(categoryRequests)
    .where(eq(categoryRequests.id, requestId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!request) {
    throw new AppError(
      'Category request not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  if (request.status !== 'PENDING') {
    throw new AppError(
      'Only pending requests can be reviewed',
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
    const categoryName = data?.name?.trim() || request.name;
    await ensureUniqueActiveCategoryName(categoryName);

    const slug = data?.slug?.trim() || (await generateUniqueSlug(categoryName));

    // Create the category
    const [newCategory] = await db
      .insert(serviceCategories)
      .values({
        name: categoryName,
        slug,
        description: request.description || '',
      })
      .returning();

    updatePayload.createdCategoryId = newCategory.id;
  }

  const [updatedRequest] = await db
    .update(categoryRequests)
    .set(updatePayload)
    .where(eq(categoryRequests.id, requestId))
    .returning();

  return updatedRequest;
}
