import { z } from 'zod';
import { WagesType } from '../../shared/enums';

// ── Create ─────────────────────────────────────────────────
export const createProviderServiceSchema = {
  body: z.object({
    categoryId: z.string().uuid(),
    serviceTemplateId: z.string().uuid(),
    wagesType: z.nativeEnum(WagesType),
    rate: z.number().min(0),
    description: z.string().max(1000).optional(),
    includes: z.array(z.string().max(200)).max(20).optional(),
    excludes: z.array(z.string().max(200)).max(20).optional(),
    whyUse: z.array(z.string().max(200)).max(20).optional(),
  }),
};

// ── Update ─────────────────────────────────────────────────
export const updateProviderServiceSchema = {
  params: z.object({
    serviceId: z.string().uuid(),
  }),
  body: z.object({
    categoryId: z.string().uuid().optional(),
    serviceTemplateId: z.string().uuid().optional(),
    wagesType: z.nativeEnum(WagesType).optional(),
    rate: z.number().min(0).optional(),
    description: z.string().max(1000).optional(),
    includes: z.array(z.string().max(200)).max(20).optional(),
    excludes: z.array(z.string().max(200)).max(20).optional(),
    whyUse: z.array(z.string().max(200)).max(20).optional(),
    isActive: z.boolean().optional(),
  }),
};

// ── Param ──────────────────────────────────────────────────
export const providerServiceParamSchema = {
  params: z.object({
    serviceId: z.string().uuid(),
  }),
};

// ── List Mine ──────────────────────────────────────────────
export const listMyProviderServicesSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
    categoryId: z.string().uuid().optional(),
  }),
};

// ── List All ───────────────────────────────────────────────
export const listProviderServicesSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
    providerId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
  }),
};

// ── Get by ID ──────────────────────────────────────────────
export const getProviderServiceSchema = {
  params: z.object({
    serviceId: z.string().uuid(),
  }),
};
