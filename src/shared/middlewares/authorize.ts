import { Context, Next } from 'hono';
import { AppError } from '../errors/AppError';
import { ErrorCode, ErrorCodeStatus } from '../errors/errorCodes';

export function authorize(...allowedRoles: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user) {
      throw new AppError(
        'Authentication required',
        ErrorCodeStatus[ErrorCode.UNAUTHORIZED],
        ErrorCode.UNAUTHORIZED,
      );
    }

    if (!allowedRoles.includes(user.role)) {
      throw new AppError(
        'You do not have permission to perform this action',
        ErrorCodeStatus[ErrorCode.FORBIDDEN],
        ErrorCode.FORBIDDEN,
      );
    }

    await next();
  };
}
