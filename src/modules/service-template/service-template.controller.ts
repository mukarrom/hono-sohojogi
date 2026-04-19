import { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as serviceTemplateService from './service-template.service';

/** POST / — Create service template (admin). Accepts multipart/form-data; image is optional. */
export async function create(c: Context) {
  const formData = await c.req.parseBody({ all: true });

  const data: Record<string, unknown> = {};
  if (formData['categoryId'] !== undefined) data.categoryId = formData['categoryId'];
  if (formData['title'] !== undefined) data.title = formData['title'];
  if (formData['subtitle'] !== undefined) data.subtitle = formData['subtitle'];
  if (formData['defaultWagesType'] !== undefined) data.defaultWagesType = formData['defaultWagesType'];
  if (formData['sortOrder'] !== undefined) data.sortOrder = Number(formData['sortOrder']);

  let imageBuffer: Buffer | undefined;
  const imageFile = formData['image'];
  if (imageFile && imageFile instanceof File) {
    const arrayBuffer = await imageFile.arrayBuffer();
    imageBuffer = Buffer.from(arrayBuffer);
  }

  const template = await serviceTemplateService.create(
    data as {
      categoryId: string;
      title: string;
      subtitle?: string;
      defaultWagesType: string;
      sortOrder?: number;
    },
    imageBuffer,
  );

  return sendResponse(c, 201, 'Service template created', template);
}

/** PATCH /:templateId — Update service template (admin). Accepts multipart/form-data; image is optional. */
export async function update(c: Context) {
  const { templateId } = c.req.param();

  const formData = await c.req.parseBody({ all: true });

  const data: Record<string, unknown> = {};
  if (formData['categoryId'] !== undefined) data.categoryId = formData['categoryId'];
  if (formData['title'] !== undefined) data.title = formData['title'];
  if (formData['subtitle'] !== undefined) data.subtitle = formData['subtitle'];
  if (formData['defaultWagesType'] !== undefined) data.defaultWagesType = formData['defaultWagesType'];
  if (formData['sortOrder'] !== undefined) data.sortOrder = Number(formData['sortOrder']);
  if (formData['isActive'] !== undefined) {
    const isActiveStr = String(formData['isActive']);
    data.isActive = isActiveStr === 'true' || isActiveStr === '1';
  }

  let imageBuffer: Buffer | undefined;
  const imageFile = formData['image'];
  if (imageFile && imageFile instanceof File) {
    const arrayBuffer = await imageFile.arrayBuffer();
    imageBuffer = Buffer.from(arrayBuffer);
  }

  const template = await serviceTemplateService.update(
    templateId,
    data as {
      categoryId?: string;
      title?: string;
      subtitle?: string;
      defaultWagesType?: string;
      isActive?: boolean;
      sortOrder?: number;
    },
    imageBuffer,
  );

  return sendResponse(c, 200, 'Service template updated', template);
}

/** GET /?categoryId=xxx — List templates by category (public) */
export async function listByCategory(c: Context) {
  const { categoryId, page, limit } = c.req.query();

  const result = await serviceTemplateService.listByCategory(
    categoryId,
    Number(page) || 1,
    Number(limit) || 50,
  );

  return sendResponse(c, 200, 'Service templates retrieved', result.templates, result.meta);
}

/** GET /all — List all templates for admin (includes inactive) */
export async function listAll(c: Context) {
  const templates = await serviceTemplateService.listAll();
  return sendResponse(c, 200, 'All service templates retrieved', templates);
}

/** GET /:templateId — Get single template */
export async function getById(c: Context) {
  const { templateId } = c.req.param();
  const template = await serviceTemplateService.getById(templateId);
  return sendResponse(c, 200, 'Service template retrieved', template);
}

/** DELETE /:templateId — Soft delete (admin) */
export async function softDelete(c: Context) {
  const { templateId } = c.req.param();
  await serviceTemplateService.softDelete(templateId);
  return sendResponse(c, 200, 'Service template deleted', null);
}

// ── Template Requests ────────────────────────────────────────────────────────

/** POST /requests — Submit a template request (customer / provider) */
export async function requestTemplate(c: Context) {
  const { userId } = c.get('user');

  const contentType = c.req.header('content-type') || '';
  let data: Record<string, unknown>;
  let imageBuffer: Buffer | undefined;

  if (contentType.includes('multipart/form-data')) {
    const formData = await c.req.parseBody({ all: true });
    data = {
      categoryId: formData['categoryId'],
      title: formData['title'],
      subtitle: formData['subtitle'],
    };

    const imageFile = formData['image'];
    if (imageFile && imageFile instanceof File) {
      const arrayBuffer = await imageFile.arrayBuffer();
      imageBuffer = Buffer.from(arrayBuffer);
    }
  } else {
    data = await c.req.json();
  }

  const result = await serviceTemplateService.requestTemplate(
    userId,
    data as { categoryId: string; title: string; subtitle?: string },
    imageBuffer,
  );

  return sendResponse(c, 201, 'Service template request submitted', result);
}

/** GET /requests — List all template requests (admin) */
export async function listRequests(c: Context) {
  const query = c.req.query();
  const { requests, meta } = await serviceTemplateService.listRequests(query);
  return sendResponse(c, 200, 'Service template requests retrieved', requests, meta);
}

/** PATCH /requests/:requestId/review — Approve or reject a request (admin) */
export async function reviewRequest(c: Context) {
  const { requestId } = c.req.param();
  const { userId } = c.get('user');

  const contentType = c.req.header('content-type') || '';
  let body: Record<string, unknown>;
  let imageBuffer: Buffer | undefined;

  if (contentType.includes('multipart/form-data')) {
    const formData = await c.req.parseBody({ all: true });
    body = {
      action: formData['action'],
      adminNote: formData['adminNote'],
    };

    const imageFile = formData['image'];
    if (imageFile && imageFile instanceof File) {
      const arrayBuffer = await imageFile.arrayBuffer();
      imageBuffer = Buffer.from(arrayBuffer);
    }
  } else {
    body = await c.req.json();
  }

  const action = body.action as 'APPROVED' | 'REJECTED';

  const result = await serviceTemplateService.reviewRequest(
    userId,
    requestId,
    action,
    { adminNote: body.adminNote as string | undefined },
    imageBuffer,
  );

  return sendResponse(c, 200, `Service template request ${action.toLowerCase()}`, result);
}
