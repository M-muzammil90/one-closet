import crypto from 'crypto';
import { OtpRateLimit } from '../models/OtpRateLimit.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/http.js';
import { normalizeEmail } from '../utils/crypto.js';

export async function enforceOtpRateLimits(input: {
  purpose: 'register' | 'checkout' | 'password_reset';
  action?: 'send' | 'verify';
  email: string;
  ip?: string;
  emailLimit?: number;
  ipLimit?: number;
  windowMs?: number;
  generic?: boolean;
}) {
  const windowMs = input.windowMs ?? 60 * 60 * 1000;
  const emailLimit = input.emailLimit ?? 5;
  // Per-email quota is the primary brute-force defense; the IP quota is wider
  // so customers behind shared mobile/office NAT or a CDN edge are not blocked.
  const ipLimit = input.ipLimit ?? 40;
  const keys = [
    `email:${input.purpose}:${input.action || 'send'}:${normalizeEmail(input.email)}`,
    ...(input.ip ? [`ip:${input.purpose}:${input.action || 'send'}:${input.ip}`] : []),
  ];
  const now = new Date();
  const quota: Array<[string, number]> = keys.map((key, index) => [
    crypto.createHmac('sha256', env.OTP_HASH_SECRET).update(key).digest('hex'),
    index === 0 ? emailLimit : ipLimit,
  ]);

  for (const [key, limit] of quota) {
    const accepted = await OtpRateLimit.findOneAndUpdate(
      { key, windowExpiresAt: { $gt: now }, count: { $lt: limit } },
      { $inc: { count: 1 } },
      { returnDocument: 'after' }
    );
    if (accepted) continue;

    try {
      const reset = await OtpRateLimit.findOneAndUpdate(
        { key, windowExpiresAt: { $lte: now } },
        { $set: { count: 1, windowExpiresAt: new Date(now.getTime() + windowMs) } },
        { returnDocument: 'after' }
      );
      if (reset) continue;
      await OtpRateLimit.create({ key, count: 1, windowExpiresAt: new Date(now.getTime() + windowMs) });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const raced = await OtpRateLimit.findOneAndUpdate(
        { key, windowExpiresAt: { $gt: now }, count: { $lt: limit } },
        { $inc: { count: 1 } },
        { returnDocument: 'after' }
      );
      if (raced) continue;
      if (input.generic) return false;
      throw new AppError(429, 'Too many verification requests. Please try again later.', 'OTP_RATE_LIMIT');
    }
  }
  return true;
}

/**
 * Refund a send-quota increment only when our own mail transport provably did
 * not hand the message to the provider (configuration or pre-acceptance SMTP
 * failure). Never refunds invalid recipients, invalid messages, or ambiguous
 * timeouts, so attackers cannot use mail errors to bypass OTP throttling.
 */
export async function refundOtpRateLimits(input: {
  purpose: 'register' | 'checkout' | 'password_reset';
  action?: 'send' | 'verify';
  email: string;
  ip?: string;
}) {
  const keys = [
    `email:${input.purpose}:${input.action || 'send'}:${normalizeEmail(input.email)}`,
    ...(input.ip ? [`ip:${input.purpose}:${input.action || 'send'}:${input.ip}`] : []),
  ];
  for (const key of keys) {
    const hashed = crypto.createHmac('sha256', env.OTP_HASH_SECRET).update(key).digest('hex');
    await OtpRateLimit.updateOne(
      { key: hashed, count: { $gt: 0 } },
      { $inc: { count: -1 } }
    );
  }
}

export async function acquireOtpSendLock(purpose: 'register' | 'checkout' | 'password_reset', email: string) {
  const key = crypto.createHmac('sha256', env.OTP_HASH_SECRET)
    .update(`send-lock:${purpose}:${normalizeEmail(email)}`)
    .digest('hex');
  const now = new Date();
  const lockUntil = new Date(now.getTime() + 30_000);
  try {
    const lock = await OtpRateLimit.findOneAndUpdate(
      { key, $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }, { lockUntil: { $exists: false } }] },
      { $set: { key, count: 0, lockUntil, windowExpiresAt: lockUntil } },
      { upsert: true, returnDocument: 'after' }
    );
    return lock ? { key, lockUntil } : null;
  } catch (error: any) {
    if (error?.code === 11000) return null;
    throw error;
  }
}

export async function releaseOtpSendLock(lock: { key: string; lockUntil: Date }) {
  await OtpRateLimit.updateOne(
    { key: lock.key, lockUntil: lock.lockUntil },
    { $set: { lockUntil: null, windowExpiresAt: new Date(0) } }
  );
}
