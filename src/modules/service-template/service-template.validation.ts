import { z } from 'zod';
import { CategoryRequestStatus, WagesType } from '../../shared/enums';

/**
 * Custom preprocess for multipart boolean fields.
 * "true" -> true, "false" -> false, booleans pass through.
 */
const coerceBoolean = z.preprocess((val) => {
  if (typeof val === 'string') {
    if (val === 'true') return true;
    if (val === 'false') return false;
  }
  return val;
}, z.boolean());

const wagesTypeEnum = z.enum([
  WagesType.PER_HOUR,
  WagesType.PER_DAY,
  WagesType.FIXED_PRICE,
]);

const reviewDecisionValues = [
  CategoryRequestStatus.APPROVED,
  CategoryRequestStatus.REJECTED,
] as const;

const updateServiceTemplateBodySchema = z
  .object({
    categoryId: z.string().min(1).optional(),
    title: z.string().min(1).max(200).optional(),
    subtitle: z.string().max(500).optional(),
    defaultWagesType: wagesTypeEnum.optional(),
    isActive: coerceBoolean.optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'At least one field is required for update',
  });

// ── Create ──────────────────────────────────────────────
export const createServiceTemplateSchema = {
  body: z.object({
    categoryId: z.string().min(1, 'Category ID is required'),
    title: z.string().min(1, 'Title is required').max(200),
    subtitle: z.string().max(500).optional(),
    defaultWagesType: wagesTypeEnum.default(WagesType.PER_HOUR),
    sortOrder: z.coerce.number().int().min(0).default(0),
  }),
};

// ── Update ──────────────────────────────────────────────
export const updateServiceTemplateSchema = {
  params: z.object({
    templateId: z.string().min(1, 'Template ID is required'),
  }),
  body: updateServiceTemplateBodySchema,
};

// ── Param ID ────────────────────────────────────────────
export const serviceTemplateParamSchema = {
  params: z.object({
    templateId: z.string().min(1, 'Template ID is required'),
  }),
};

// ── List by Category ────────────────────────────────────
export const listServiceTemplatesSchema = {
  query: z.object({
    categoryId: z.string().min(1, 'Category ID is required'),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

// ── Request schemas (customer / provider) ───────────────
export const requestServiceTemplateSchema = {
  body: z.object({
    categoryId: z.string().min(1, 'Category ID is required'),
    title: z.string().trim().min(1).max(200),
    subtitle: z.string().trim().max(500).optional(),
  }),
};

// ── List requests (admin) ───────────────────────────────
export const listServiceTemplateRequestsSchema = {
  query: z.object({
    status: z.enum([
      CategoryRequestStatus.PENDING,
      CategoryRequestStatus.APPROVED,
      CategoryRequestStatus.REJECTED,
    ]).optional(),
    categoryId: z.string().min(1).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

// ── Review request (admin) ──────────────────────────────
export const reviewServiceTemplateRequestSchema = {
  params: z.object({
    requestId: z.string().min(1, 'Request ID is required'),
  }),
  body: z.object({
    action: z.enum(reviewDecisionValues),
    adminNote: z.string().trim().max(500).optional(),
  }),
};
