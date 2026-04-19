import { StatusCode } from 'hono/utils/http-status';

export enum ErrorCode {
  // ── Auth ──────────────────────────────────────────────
  INVALID_OTP = 'INVALID_OTP',
  OTP_EXPIRED = 'OTP_EXPIRED',
  OTP_MAX_ATTEMPTS = 'OTP_MAX_ATTEMPTS',
  INVALID_TOKEN = 'INVALID_TOKEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  TOKEN_REUSE_DETECTED = 'TOKEN_REUSE_DETECTED',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',

  // ── Validation ────────────────────────────────────────
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',

  // ── Resource ──────────────────────────────────────────
  NOT_FOUND = 'NOT_FOUND',
  ALREADY_EXISTS = 'ALREADY_EXISTS',
  CONFLICT = 'CONFLICT',

  // ── User ──────────────────────────────────────────────
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  USER_BLOCKED = 'USER_BLOCKED',
  USER_INACTIVE = 'USER_INACTIVE',

  // ── Provider ──────────────────────────────────────────
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  PROVIDER_NOT_APPROVED = 'PROVIDER_NOT_APPROVED',
  PROVIDER_NOT_AVAILABLE = 'PROVIDER_NOT_AVAILABLE',
  KYC_ALREADY_SUBMITTED = 'KYC_ALREADY_SUBMITTED',
  KYC_NOT_SUBMITTED = 'KYC_NOT_SUBMITTED',
  DEVICE_LIMIT_EXCEEDED = 'DEVICE_LIMIT_EXCEEDED',

  // ── Booking ───────────────────────────────────────────
  BOOKING_NOT_FOUND = 'BOOKING_NOT_FOUND',
  INVALID_BOOKING_STATUS = 'INVALID_BOOKING_STATUS',
  INVALID_PIN = 'INVALID_PIN',
  EXTENSION_NOT_FOUND = 'EXTENSION_NOT_FOUND',
  EXTENSION_ALREADY_EXISTS = 'EXTENSION_ALREADY_EXISTS',

  // ── Payment ───────────────────────────────────────────
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_NOT_FOUND = 'PAYMENT_NOT_FOUND',
  DUPLICATE_PAYMENT = 'DUPLICATE_PAYMENT',

  // ── Wallet ────────────────────────────────────────────
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  DUPLICATE_TRANSACTION = 'DUPLICATE_TRANSACTION',

  // ── Voucher ───────────────────────────────────────────
  VOUCHER_NOT_FOUND = 'VOUCHER_NOT_FOUND',
  VOUCHER_EXPIRED = 'VOUCHER_EXPIRED',
  VOUCHER_ALREADY_USED = 'VOUCHER_ALREADY_USED',

  // ── Chat ──────────────────────────────────────────────
  CONVERSATION_NOT_FOUND = 'CONVERSATION_NOT_FOUND',

  // ── Rate Limiting ─────────────────────────────────────
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',

  // ── Generic ───────────────────────────────────────────
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  BAD_REQUEST = 'BAD_REQUEST',
}

export const ErrorCodeStatus: Record<ErrorCode, StatusCode> = {
  [ErrorCode.INVALID_OTP]: 401,
  [ErrorCode.OTP_EXPIRED]: 401,
  [ErrorCode.OTP_MAX_ATTEMPTS]: 429,
  [ErrorCode.INVALID_TOKEN]: 401,
  [ErrorCode.TOKEN_EXPIRED]: 401,
  [ErrorCode.TOKEN_REUSE_DETECTED]: 401,
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.INVALID_INPUT]: 400,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.ALREADY_EXISTS]: 409,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.USER_NOT_FOUND]: 404,
  [ErrorCode.USER_BLOCKED]: 403,
  [ErrorCode.USER_INACTIVE]: 403,
  [ErrorCode.PROVIDER_NOT_FOUND]: 404,
  [ErrorCode.PROVIDER_NOT_APPROVED]: 403,
  [ErrorCode.PROVIDER_NOT_AVAILABLE]: 400,
  [ErrorCode.KYC_ALREADY_SUBMITTED]: 409,
  [ErrorCode.KYC_NOT_SUBMITTED]: 400,
  [ErrorCode.DEVICE_LIMIT_EXCEEDED]: 409,
  [ErrorCode.BOOKING_NOT_FOUND]: 404,
  [ErrorCode.INVALID_BOOKING_STATUS]: 400,
  [ErrorCode.INVALID_PIN]: 401,
  [ErrorCode.EXTENSION_NOT_FOUND]: 404,
  [ErrorCode.EXTENSION_ALREADY_EXISTS]: 409,
  [ErrorCode.PAYMENT_FAILED]: 400,
  [ErrorCode.PAYMENT_NOT_FOUND]: 404,
  [ErrorCode.DUPLICATE_PAYMENT]: 409,
  [ErrorCode.INSUFFICIENT_BALANCE]: 400,
  [ErrorCode.DUPLICATE_TRANSACTION]: 409,
  [ErrorCode.VOUCHER_NOT_FOUND]: 404,
  [ErrorCode.VOUCHER_EXPIRED]: 400,
  [ErrorCode.VOUCHER_ALREADY_USED]: 409,
  [ErrorCode.CONVERSATION_NOT_FOUND]: 404,
  [ErrorCode.RATE_LIMIT_EXCEEDED]: 429,
  [ErrorCode.INTERNAL_ERROR]: 500,
  [ErrorCode.BAD_REQUEST]: 400,
};
