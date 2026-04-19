import { eq, and } from 'drizzle-orm';
import { db } from '../../config/db';
import { users, otpTokens, refreshTokens } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import {
  generateOTP,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  logger,
} from '../../shared/utils';
import { UserRole } from '../../shared/enums';

const MAX_OTP_ATTEMPTS = 5;
const REFRESH_TOKEN_EXPIRY_DAYS = 30;

export async function requestOtp(mobile: string, role?: UserRole) {
  const effectiveRole = role ?? UserRole.CUSTOMER;

  // Check for existing OTP record
  const [existing] = await db
    .select()
    .from(otpTokens)
    .where(and(eq(otpTokens.mobile, mobile), eq(otpTokens.role, effectiveRole)))
    .limit(1);

  if (existing) {
    if ((existing.attempts ?? 0) >= MAX_OTP_ATTEMPTS) {
      throw new AppError(
        'Maximum OTP attempts reached. Please try again later.',
        ErrorCodeStatus[ErrorCode.OTP_MAX_ATTEMPTS],
        ErrorCode.OTP_MAX_ATTEMPTS,
      );
    }

    // Delete old OTP before generating new one
    await db.delete(otpTokens).where(eq(otpTokens.id, existing.id));
  }

  const { otp, expiresAt } = generateOTP();

  await db.insert(otpTokens).values({
    mobile,
    otp,
    role: effectiveRole,
    attempts: 0,
    expiresAt,
  });

  logger.info(`OTP generated for ${mobile} (role: ${effectiveRole})`);

  // In production, send OTP via SMS here
  return { otp };
}

export async function verifyOtp(mobile: string, otp: string, role?: UserRole) {
  const effectiveRole = role ?? UserRole.CUSTOMER;

  // Find OTP record
  const [otpRecord] = await db
    .select()
    .from(otpTokens)
    .where(and(eq(otpTokens.mobile, mobile), eq(otpTokens.role, effectiveRole)))
    .limit(1);

  if (!otpRecord) {
    throw new AppError(
      'OTP has expired or does not exist',
      ErrorCodeStatus[ErrorCode.OTP_EXPIRED],
      ErrorCode.OTP_EXPIRED,
    );
  }

  if ((otpRecord.attempts ?? 0) >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      'Maximum OTP attempts reached. Please request a new OTP.',
      ErrorCodeStatus[ErrorCode.OTP_MAX_ATTEMPTS],
      ErrorCode.OTP_MAX_ATTEMPTS,
    );
  }

  // Check expiry
  if (new Date() > otpRecord.expiresAt) {
    await db.delete(otpTokens).where(eq(otpTokens.id, otpRecord.id));
    throw new AppError(
      'OTP has expired',
      ErrorCodeStatus[ErrorCode.OTP_EXPIRED],
      ErrorCode.OTP_EXPIRED,
    );
  }

  // Increment attempts
  await db
    .update(otpTokens)
    .set({ attempts: (otpRecord.attempts ?? 0) + 1 })
    .where(eq(otpTokens.id, otpRecord.id));

  // Compare OTP
  if (otpRecord.otp !== otp) {
    throw new AppError(
      'Invalid OTP',
      ErrorCodeStatus[ErrorCode.INVALID_OTP],
      ErrorCode.INVALID_OTP,
    );
  }

  // OTP is valid — delete it
  await db.delete(otpTokens).where(eq(otpTokens.id, otpRecord.id));

  // Find or create user
  let [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.mobile, mobile), eq(users.role, effectiveRole)))
    .limit(1);

  if (!user) {
    const [newUser] = await db
      .insert(users)
      .values({
        mobile,
        role: effectiveRole,
      })
      .returning();
    user = newUser;
  }

  // Update lastLoginAt
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  // Generate tokens
  const tokenPayload = { userId: user.id, role: user.role };
  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);

  // Store refresh token
  const refreshExpiresAt = new Date();
  refreshExpiresAt.setDate(refreshExpiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

  await db.insert(refreshTokens).values({
    userId: user.id,
    token: refreshToken,
    expiresAt: refreshExpiresAt,
  });

  logger.info(`User ${user.id} logged in (role: ${effectiveRole})`);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      mobile: user.mobile,
      role: user.role,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      isActive: user.isActive,
    },
  };
}

export async function refreshToken(token: string) {
  // Verify the refresh token signature
  let payload: { userId: string; role: string };
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError(
      'Invalid or expired refresh token',
      ErrorCodeStatus[ErrorCode.INVALID_TOKEN],
      ErrorCode.INVALID_TOKEN,
    );
  }

  // Find the token in DB
  const [storedToken] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, token))
    .limit(1);

  if (!storedToken) {
    // Token reuse detected — delete ALL tokens for this user
    await db
      .delete(refreshTokens)
      .where(eq(refreshTokens.userId, payload.userId));

    logger.warn(`Refresh token reuse detected for user ${payload.userId}`);

    throw new AppError(
      'Token reuse detected. All sessions have been revoked.',
      ErrorCodeStatus[ErrorCode.TOKEN_REUSE_DETECTED],
      ErrorCode.TOKEN_REUSE_DETECTED,
    );
  }

  // Check expiry
  if (new Date() > storedToken.expiresAt) {
    await db.delete(refreshTokens).where(eq(refreshTokens.id, storedToken.id));
    throw new AppError(
      'Refresh token has expired',
      ErrorCodeStatus[ErrorCode.TOKEN_EXPIRED],
      ErrorCode.TOKEN_EXPIRED,
    );
  }

  // Delete old token (rotation)
  await db.delete(refreshTokens).where(eq(refreshTokens.id, storedToken.id));

  // Generate new token pair
  const tokenPayload = { userId: payload.userId, role: payload.role };
  const newAccessToken = signAccessToken(tokenPayload);
  const newRefreshToken = signRefreshToken(tokenPayload);

  // Store new refresh token
  const refreshExpiresAt = new Date();
  refreshExpiresAt.setDate(refreshExpiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

  await db.insert(refreshTokens).values({
    userId: payload.userId,
    token: newRefreshToken,
    expiresAt: refreshExpiresAt,
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

export async function logout(token: string) {
  await db.delete(refreshTokens).where(eq(refreshTokens.token, token));
}
