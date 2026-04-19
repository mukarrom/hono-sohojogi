import crypto from 'crypto';

export interface OtpResult {
  otp: string;
  expiresAt: Date;
}

export function generateOTP(expiryMinutes = 5): OtpResult {
  const otp = crypto.randomInt(100000, 999999).toString();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
  return { otp, expiresAt };
}
