import { z } from 'zod';
import { CategoryRequestStatus } from '../../shared/enums';

/**
 * Coerces a multipart form string to a boolean.
 * Accepts actual booleans (JSON) or the strings 'true'/'false' (form data).
 */
const coerceBoolean = z.preprocess(
  (v) => (v === 'true' ? true : v === 'false' ? false : v),
  z.boolean(),
);

const updateCategoryBodySchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: coerceBoolean.optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'At least one field is required for update',
  });

const reviewDecisionValues = [
  CategoryRequestStatus.APPROVED,
  CategoryRequestStatus.REJECTED,
] as const;

// ── Create Category (admin) ─────────────────────────────
export const createCategorySchema = {
  body: z.object({
    name: z.string().min(1).max(100),
    slug: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: coerceBoolean.optional(),
  }),
};

// ── Update Category (admin) ─────────────────────────────
export const updateCategorySchema = {
  params: z.object({
    categoryId: z.string().min(1, 'Category ID is required'),
  }),
  body: updateCategoryBodySchema,
};

// ── Category ID Param ───────────────────────────────────
export const categoryParamSchema = {
  params: z.object({
    categoryId: z.string().min(1, 'Category ID is required'),
  }),
};

// ── Request Category (customer / provider) ──────────────
export const requestCategorySchema = {
  body: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional(),
  }),
};

// ── Review Request (admin) ──────────────────────────────
export const reviewRequestSchema = {
  params: z.object({
    requestId: z.string().min(1, 'Request ID is required'),
  }),
  body: z.object({
    action: z.enum(reviewDecisionValues),
    adminNote: z.string().max(500).optional(),
    name: z.string().min(1).max(100).optional(),
    slug: z.string().min(1).max(100).optional(),
  }),
};
