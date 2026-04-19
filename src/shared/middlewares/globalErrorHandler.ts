import { Context } from 'hono';
import { AppError } from '../errors/AppError';
import { logger } from '../utils/logger';
import config from '../../config';

export function globalErrorHandler(err: Error, c: Context) {
  if (err instanceof AppError) {
    return c.json(
      {
        success: false,
        message: err.message,
        statusCode: err.statusCode,
        errorCode: err.errorCode,
        ...(err.validationErrors && { errors: err.validationErrors }),
        ...(config.isDevelopment && { stack: err.stack }),
      },
      err.statusCode as any,
    );
  }

  // Zod validation error
  if (err.name === 'ZodError') {
    const zodErr = err as any;
    const errors: Record<string, string> = {};
    for (const issue of zodErr.issues || []) {
      errors[issue.path.join('.')] = issue.message;
    }
    return c.json(
      {
        success: false,
        message: 'Validation failed',
        statusCode: 400,
        errorCode: 'VALIDATION_ERROR',
        errors,
      },
      400,
    );
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return c.json(
      {
        success: false,
        message: 'Invalid token',
        statusCode: 401,
        errorCode: 'INVALID_TOKEN',
      },
      401,
    );
  }

  if (err.name === 'TokenExpiredError') {
    return c.json(
      {
        success: false,
        message: 'Token expired',
        statusCode: 401,
        errorCode: 'TOKEN_EXPIRED',
      },
      401,
    );
  }

  // PostgreSQL unique violation (code 23505)
  if ((err as any).code === '23505') {
    return c.json(
      {
        success: false,
        message: 'Duplicate entry — resource already exists',
        statusCode: 409,
        errorCode: 'ALREADY_EXISTS',
      },
      409,
    );
  }

  // PostgreSQL foreign key violation (code 23503)
  if ((err as any).code === '23503') {
    return c.json(
      {
        success: false,
        message: 'Referenced resource not found',
        statusCode: 400,
        errorCode: 'BAD_REQUEST',
      },
      400,
    );
  }

  // Unhandled error
  logger.error('Unhandled error:', err);
  return c.json(
    {
      success: false,
      message: config.isProduction ? 'Internal server error' : err.message,
      statusCode: 500,
      errorCode: 'INTERNAL_ERROR',
      ...(config.isDevelopment && { stack: err.stack }),
    },
    500,
  );
}
