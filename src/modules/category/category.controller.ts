import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as categoryService from './category.service';

/** POST / — Create category (admin). Accepts multipart/form-data; icon is optional. */
export async function create(c: Context) {
  const formData = await c.req.parseBody({ all: true });

  const data: Record<string, unknown> = {};
  if (formData['name'] !== undefined) data.name = formData['name'];
  if (formData['slug'] !== undefined) data.slug = formData['slug'];
  if (formData['description'] !== undefined) data.description = formData['description'];
  if (formData['sortOrder'] !== undefined) data.sortOrder = Number(formData['sortOrder']);
  if (formData['isActive'] !== undefined) {
    const isActiveStr = String(formData['isActive']);
    data.isActive = isActiveStr === 'true' || isActiveStr === '1';
  }

  let iconBuffer: Buffer | undefined;
  const iconFile = formData['icon'];
  if (iconFile && iconFile instanceof File) {
    const arrayBuffer = await iconFile.arrayBuffer();
    iconBuffer = Buffer.from(arrayBuffer);
  }

  const category = await categoryService.create(
    data as { name: string; slug?: string; description?: string; sortOrder?: number; isActive?: boolean },
    iconBuffer,
  );

  return sendResponse(c, 201, 'Category created', category);
}

/** GET / — List categories (public) */
export async function list(c: Context) {
  const categories = await categoryService.list();
  return sendResponse(c, 200, 'Categories retrieved', categories);
}

/** GET /:categoryId — Get single category (public) */
export async function getById(c: Context) {
  const { categoryId } = c.req.param();
  const category = await categoryService.getById(categoryId);
  return sendResponse(c, 200, 'Category retrieved', category);
}

/** PATCH /:categoryId — Update category (admin). Accepts multipart/form-data; icon is optional. */
export async function update(c: Context) {
  const { categoryId } = c.req.param();

  const formData = await c.req.parseBody({ all: true });

  const data: Record<string, unknown> = {};
  if (formData['name'] !== undefined) data.name = formData['name'];
  if (formData['description'] !== undefined) data.description = formData['description'];
  if (formData['sortOrder'] !== undefined) data.sortOrder = Number(formData['sortOrder']);
  if (formData['isActive'] !== undefined) {
    const isActiveStr = String(formData['isActive']);
    data.isActive = isActiveStr === 'true' || isActiveStr === '1';
  }

  let iconBuffer: Buffer | undefined;
  const iconFile = formData['icon'];
  if (iconFile && iconFile instanceof File) {
    const arrayBuffer = await iconFile.arrayBuffer();
    iconBuffer = Buffer.from(arrayBuffer);
  }

  const category = await categoryService.update(
    categoryId,
    data as { name?: string; description?: string; sortOrder?: number; isActive?: boolean },
    iconBuffer,
  );

  return sendResponse(c, 200, 'Category updated', category);
}

/** DELETE /:categoryId — Soft-delete category (admin) */
export async function softDelete(c: Context) {
  const categoryId = c.req.param('categoryId') || '';
  await categoryService.softDelete(categoryId);
  return sendResponse(c, 200, 'Category deleted', null);
}

// ── Category Requests ────────────────────────────────────────────────────────

/** POST /requests — Submit a category request (customer / provider) */
export async function requestCategory(c: Context) {
  const { userId, role } = c.get('user');
  const body = await c.req.json();
  const request = await categoryService.requestCategory(userId, role, body);
  return sendResponse(c, 201, 'Category request submitted', request);
}

/** GET /requests — List all category requests (admin) */
export async function listRequests(c: Context) {
  const query = c.req.query();
  const { requests, meta } = await categoryService.listRequests(query);
  return sendResponse(c, 200, 'Category requests retrieved', requests, meta);
}

/** PATCH /requests/:requestId/review — Approve or reject a request (admin) */
export async function reviewRequest(c: Context) {
  const { requestId } = c.req.param();
  const { userId } = c.get('user');

  const contentType = c.req.header('content-type') || '';
  let body: Record<string, unknown>;

  if (contentType.includes('multipart/form-data')) {
    const formData = await c.req.parseBody({ all: true });
    body = {
      action: formData['action'],
      adminNote: formData['adminNote'],
      name: formData['name'],
      slug: formData['slug'],
    };
  } else {
    body = await c.req.json();
  }

    const action = String(body.action) as 'APPROVED' | 'REJECTED';

  const result = await categoryService.reviewRequest(userId, requestId, action, {
    adminNote: body.adminNote as string | undefined,
    name: body.name as string | undefined,
    slug: body.slug as string | undefined,
  });

  return sendResponse(c, 200, `Category request ${action.toLowerCase()}`, result);
}
