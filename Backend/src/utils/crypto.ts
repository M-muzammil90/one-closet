import crypto from 'crypto';
import { env } from '../config/env.js';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Server-keyed HMAC prevents offline brute force of short OTPs/tokens if the
// database leaks. The name is kept for compatibility with existing field names.
export function hashSha256(value: string): string {
  return crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(value).digest('hex');
}

export function hashesEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function hashOtp(value: string, purpose: 'register' | 'checkout', email: string): string {
  return crypto.createHmac('sha256', env.OTP_HASH_SECRET)
    .update(`${purpose}:${normalizeEmail(email)}:${value}`)
    .digest('hex');
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function slugifyText(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function safeString(v: unknown): string {
  return typeof v === 'string' ? v : '';
}
