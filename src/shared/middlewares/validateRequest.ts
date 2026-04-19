import { Context, Next } from 'hono';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import { ErrorCode, ErrorCodeStatus } from '../errors/errorCodes';

interface ValidationSchema {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

export function validateRequest(schema: ValidationSchema) {
  return async (c: Context, next: Next) => {
    const errors: Record<string, string> = {};

    if (schema.params) {
      const result = schema.params.safeParse(c.req.param());
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors[issue.path.join('.')] = issue.message;
        }
      }
    }

    if (schema.query) {
      const result = schema.query.safeParse(c.req.query());
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors[issue.path.join('.')] = issue.message;
        }
      }
    }

    if (schema.body) {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        throw new AppError(
          'Invalid JSON body',
          ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
          ErrorCode.VALIDATION_ERROR,
        );
      }
      const result = schema.body.safeParse(body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors[issue.path.join('.')] = issue.message;
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new AppError(
        'Validation failed',
        ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
        ErrorCode.VALIDATION_ERROR,
        true,
        errors,
      );
    }

    await next();
  };
}
