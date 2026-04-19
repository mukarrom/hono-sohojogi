import crypto from 'crypto';

export function generatePIN(): string {
  return crypto.randomInt(1000, 9999).toString();
}
