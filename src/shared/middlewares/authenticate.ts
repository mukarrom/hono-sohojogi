import { Context, Next } from 'hono';
import { AppError } from '../errors/AppError';
import { ErrorCode, ErrorCodeStatus } from '../errors/errorCodes';
import { verifyAccessToken } from '../utils/tokenHelper';

export interface AuthUser {
  userId: string;
  role: string;
}

declare module 'hono' {
  interface ContextVariableMap {
    user: AuthUser;
  }
}

export async function authenticate(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new AppError(
      'Authentication required',
      ErrorCodeStatus[ErrorCode.UNAUTHORIZED],
      ErrorCode.UNAUTHORIZED,
    );
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyAccessToken(token);
    c.set('user', { userId: payload.userId, role: payload.role });
    await next();
  } catch {
    throw new AppError(
      'Invalid or expired token',
      ErrorCodeStatus[ErrorCode.INVALID_TOKEN],
      ErrorCode.INVALID_TOKEN,
    );
  }
}
