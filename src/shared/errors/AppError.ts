import { StatusCode } from 'hono/utils/http-status';

export class AppError extends Error {
  public readonly statusCode: StatusCode;
  public readonly errorCode: string;
  public readonly isOperational: boolean;
  public readonly validationErrors?: Record<string, string>;

  constructor(
    message: string,
    statusCode: StatusCode = 500,
    errorCode = 'INTERNAL_ERROR',
    isOperational = true,
    validationErrors?: Record<string, string>,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;
    this.validationErrors = validationErrors;
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
