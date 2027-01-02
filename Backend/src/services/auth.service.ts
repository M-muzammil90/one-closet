import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { EmailOtpChallenge } from '../models/EmailOtpChallenge.js';
import { AppError } from '../utils/http.js';
import { generateOtp, generateToken, hashSha256, hashOtp, hashesEqual, normalizeEmail } from '../utils/crypto.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens.js';
import { sendPasswordResetConfirmation, sendPasswordResetEmail, sendRegistrationOtpEmail, sendWelcomeEmail } from './email.service.js';
import { mergeGuestCart } from './cart.service.js';
import { storePageUrl } from '../templates/email.js';
import { acquireOtpSendLock, enforceOtpRateLimits, releaseOtpSendLock } from './otpRateLimit.service.js';

import { env } from '../config/env.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CONCURRENT_REFRESH_GRACE_MS = 5000;
const MAX_ADMIN_SESSIONS = 5;
export const ADMIN_IDLE_EXPIRED_MESSAGE = 'Your admin session expired due to inactivity. Please sign in again.';

export function getAdminIdleTimeoutMs(): number {
  if (env.NODE_ENV === 'test' && process.env.ADMIN_IDLE_TIMEOUT_MS) {
    const parsed = Number(process.env.ADMIN_IDLE_TIMEOUT_MS);
    if (Number.isFinite(parsed) && parsed >= 50) return parsed;
  }
  return env.ADMIN_IDLE_TIMEOUT_MS;
}

function safeUser(user: any) {
  const obj = user.toObject ? user.toObject() : user;
  delete obj.passwordHash;
  return obj;
}

async function createSession(user: any, meta?: { userAgent?: string; ip?: string }) {
  const sid = generateToken(16);
  const now = new Date();
  const accessToken = signAccessToken({ sub: String(user._id), sid, role: user.role });
  const refreshToken = signRefreshToken({ sub: String(user._id), sid, role: user.role });
  await RefreshSession.create({
    user: user._id,
    sessionId: sid,
    hashedRefreshToken: hashSha256(refreshToken),
    lastActivityAt: now,
    expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    userAgent: meta?.userAgent || '',
    ip: meta?.ip || '',
  });
  if (user.role === 'admin') {
    const overflow = await RefreshSession.find({
      user: user._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    })
      .sort({ createdAt: -1 })
      .skip(MAX_ADMIN_SESSIONS)
      .select('_id')
      .lean();
    if (overflow.length > 0) {
      await RefreshSession.updateMany(
        { _id: { $in: overflow.map((s) => s._id) }, revokedAt: null },
        { $set: { revokedAt: now } }
      );
    }
  }
  return { accessToken, refreshToken, sid };
}

export async function register(input: { name: string; email: string; phone?: string; password: string; ip?: string }) {
  const email = normalizeEmail(input.email);
  await enforceOtpRateLimits({ purpose: 'register', email, ip: input.ip, emailLimit: 5, ipLimit: 20 });
  const sendLock = await acquireOtpSendLock('register', email);
  if (!sendLock) throw new AppError(429, 'A verification request is already being processed. Please wait a moment.', 'OTP_SEND_IN_PROGRESS');
  try {
  const existing = await User.findOne({ normalizedEmail: email });
  if (existing && existing.emailVerified) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
  }

  // A pending account already owns this email. Never let a second registration
  // overwrite its password/profile; just issue a fresh ownership OTP instead.
  const user = existing || new User();
  if (!existing) {
    const passwordHash = await bcrypt.hash(input.password, 12);
    user.name = input.name.trim();
    user.email = email;
    (user as any).normalizedEmail = email;
    user.phone = input.phone || '';
    (user as any).passwordHash = passwordHash;
    user.role = 'customer';
    (user as any).accountStatus = 'pending';
    (user as any).emailVerified = false;
    await user.save();
  }

  if (existing && !existing.emailVerified) {
    const latest = await EmailOtpChallenge.findOne({ email, purpose: 'register', consumedAt: null }).sort({ createdAt: -1 });
    if (latest && latest.resendAvailableAt.getTime() > Date.now()) {
      throw new AppError(429, 'A verification code was already sent. Please wait before requesting another.', 'OTP_RESEND_WAIT');
    }
  }

  const otp = generateOtp();
  const challenge = await EmailOtpChallenge.create({
    email,
    purpose: 'register',
    hashedOtp: hashOtp(otp, 'register', email),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    attempts: 0,
    maxAttempts: 5,
    resendAvailableAt: new Date(Date.now() + RESEND_MS),
    consumedAt: null,
  });
  try {
    await sendRegistrationOtpEmail(email, user.name, otp, `register:${challenge._id}`);
    await EmailOtpChallenge.updateMany({ _id: { $ne: challenge._id }, email, purpose: 'register', consumedAt: null }, { $set: { consumedAt: new Date() } });
  } catch (error) {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id });
    throw error;
  }
  return { message: 'Verification code sent to your email.', email };
  } finally {
    await releaseOtpSendLock(sendLock);
  }
}

export async function verifyEmailOtp(input: { email: string; otp: string; ip?: string }) {
  const email = normalizeEmail(input.email);
  await enforceOtpRateLimits({ purpose: 'register', action: 'verify', email, ip: input.ip, emailLimit: 10, ipLimit: 30, windowMs: 15 * 60 * 1000 });
  const challenge = await EmailOtpChallenge.findOne({ email, purpose: 'register', consumedAt: null }).sort({ createdAt: -1 });
  if (!challenge) throw new AppError(400, 'Verification code not found. Please register again.', 'OTP_NOT_FOUND');
  if (challenge.expiresAt.getTime() < Date.now()) throw new AppError(400, 'Verification code expired. Please request a new one.', 'OTP_EXPIRED');
  if (challenge.attempts >= (challenge.maxAttempts || 5)) throw new AppError(400, 'Too many invalid attempts. Please request a new code.', 'OTP_ATTEMPTS');
  if (!hashesEqual(String((challenge as any).hashedOtp), hashOtp(input.otp, 'register', email))) {
    await EmailOtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: challenge.maxAttempts || 5 } }, { $inc: { attempts: 1 } });
    throw new AppError(400, 'Invalid verification code.', 'OTP_INVALID');
  }
  const claimed = await EmailOtpChallenge.findOneAndUpdate(
    { _id: challenge._id, email, purpose: 'register', consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: challenge.maxAttempts || 5 } },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!claimed) throw new AppError(400, 'Verification code has already been used.', 'OTP_ALREADY_USED');
  const user = await User.findOne({ normalizedEmail: email });
  if (!user) throw new AppError(404, 'User not found.');
  (user as any).emailVerified = true;
  (user as any).accountStatus = 'active';
  await user.save();
  try { await sendWelcomeEmail(user.email, user.name); } catch (e) { console.error('[mail] welcome email failed', (e as Error).message); }
  return { message: 'Email verified successfully. You can now sign in.' };
}

export async function resendRegisterOtp(emailRaw: string, ip?: string) {
  const email = normalizeEmail(emailRaw);
  await enforceOtpRateLimits({ purpose: 'register', email, ip, emailLimit: 5, ipLimit: 20 });
  const sendLock = await acquireOtpSendLock('register', email);
  if (!sendLock) throw new AppError(429, 'A verification request is already being processed. Please wait a moment.', 'OTP_SEND_IN_PROGRESS');
  try {
  const genericMessage = 'If the account needs verification, a new code has been sent.';
  const user = await User.findOne({ normalizedEmail: email });
  if (!user || (user as any).emailVerified) return { message: genericMessage };
  const last = await EmailOtpChallenge.findOne({ email, purpose: 'register', consumedAt: null }).sort({ createdAt: -1 });
  if (last && last.resendAvailableAt.getTime() > Date.now()) {
    throw new AppError(429, 'Please wait before requesting another code.', 'OTP_RESEND_WAIT');
  }
  const otp = generateOtp();
  const challenge = await EmailOtpChallenge.create({ email, purpose: 'register', hashedOtp: hashOtp(otp, 'register', email), expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0, maxAttempts: 5, resendAvailableAt: new Date(Date.now() + RESEND_MS), consumedAt: null });
  try {
    await sendRegistrationOtpEmail(email, user.name, otp, `register:${challenge._id}`);
    await EmailOtpChallenge.updateMany({ _id: { $ne: challenge._id }, email, purpose: 'register', consumedAt: null }, { $set: { consumedAt: new Date() } });
  } catch (error) {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id });
    throw error;
  }
  return { message: 'A new verification code was sent.' };
  } finally {
    await releaseOtpSendLock(sendLock);
  }
}

export async function login(input: { email: string; password: string; userAgent?: string; ip?: string; cartToken?: string }) {
  const email = normalizeEmail(input.email);
  const user = await User.findOne({ normalizedEmail: email });
  if (!user) throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  if (!(user as any).emailVerified) throw new AppError(403, 'Please verify your email before logging in.', 'EMAIL_NOT_VERIFIED');
  if ((user as any).accountStatus !== 'active') throw new AppError(403, 'Account is not active.', 'ACCOUNT_INACTIVE');
  const ok = await bcrypt.compare(input.password, (user as any).passwordHash);
  if (!ok) throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  const { accessToken, refreshToken } = await createSession(user, { userAgent: input.userAgent, ip: input.ip });
  (user as any).lastLoginAt = new Date();
  await user.save();
  if (input.cartToken) {
    try { await mergeGuestCart(String(user._id), input.cartToken); } catch (e) { console.error('[cart] mergeGuestCart failed', (e as Error).message); }
  }
  return { user: safeUser(user), accessToken, refreshToken };
}

export async function refreshSession(refreshToken: string) {
  let payload: any;
  try { payload = verifyRefreshToken(refreshToken); } catch { throw new AppError(401, 'Invalid refresh session.', 'INVALID_REFRESH'); }
  if (!payload?.sub || !payload?.sid) {
    throw new AppError(401, 'Invalid refresh session.', 'INVALID_REFRESH');
  }

  const now = new Date();
  const tokenHash = hashSha256(refreshToken);
  const user = await User.findById(payload.sub);
  if (!user || (user as any).accountStatus !== 'active') {
    throw new AppError(401, 'Account not available.', 'INVALID_REFRESH');
  }

  const session = await RefreshSession.findOne({ sessionId: payload.sid, user: user._id });
  if (!session || session.revokedAt || new Date(session.expiresAt).getTime() <= now.getTime()) {
    throw new AppError(401, 'Refresh session expired or revoked.', 'INVALID_REFRESH');
  }
  if (payload.role && payload.role !== user.role) {
    await RefreshSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now } });
    throw new AppError(401, 'Refresh session expired or revoked.', 'INVALID_REFRESH');
  }

  if (user.role === 'admin') {
    const idleTimeoutMs = getAdminIdleTimeoutMs();
    const lastActiveMs = session.lastActivityAt ? new Date(session.lastActivityAt).getTime() : 0;
    if (!lastActiveMs || now.getTime() - lastActiveMs > idleTimeoutMs) {
      await RefreshSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now } });
      throw new AppError(401, ADMIN_IDLE_EXPIRED_MESSAGE, 'ADMIN_SESSION_IDLE_EXPIRED');
    }
  }

  const newAccessToken = signAccessToken({ sub: String(user._id), sid: payload.sid, role: user.role as any });
  const newRefreshToken = signRefreshToken({ sub: String(user._id), sid: payload.sid, role: user.role as any });
  const newRefreshHash = hashSha256(newRefreshToken);
  const newExpiresAt = new Date(now.getTime() + REFRESH_TTL_MS);

  const rotated = await RefreshSession.findOneAndUpdate(
    { _id: session._id, hashedRefreshToken: tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    {
      $set: {
        hashedRefreshToken: newRefreshHash,
        previousHashedRefreshToken: tokenHash,
        rotatedAt: now,
        expiresAt: newExpiresAt,
      },
    },
    { returnDocument: 'after' }
  );

  if (rotated) {
    return { user: safeUser(user), accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  // Handle concurrent refresh race within a short grace window vs. token replay attack.
  const latest = await RefreshSession.findById(session._id);
  const withinGrace =
    latest &&
    !latest.revokedAt &&
    new Date(latest.expiresAt).getTime() > now.getTime() &&
    latest.previousHashedRefreshToken === tokenHash &&
    latest.rotatedAt &&
    now.getTime() - new Date(latest.rotatedAt).getTime() <= CONCURRENT_REFRESH_GRACE_MS;

  if (withinGrace && latest) {
    const raced = await RefreshSession.findOneAndUpdate(
      { _id: latest._id, hashedRefreshToken: latest.hashedRefreshToken, revokedAt: null, expiresAt: { $gt: now } },
      { $set: { hashedRefreshToken: newRefreshHash, rotatedAt: now, expiresAt: newExpiresAt } },
      { returnDocument: 'after' }
    );
    if (raced) {
      return { user: safeUser(user), accessToken: newAccessToken, refreshToken: newRefreshToken };
    }
  }

  // Refresh token reuse detected outside grace window: revoke the entire session.
  await RefreshSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now } });
  throw new AppError(401, 'Refresh session expired or revoked.', 'INVALID_REFRESH');
}

export async function recordAdminActivity(userId: string, sid?: string) {
  const user = await User.findById(new mongoose.Types.ObjectId(userId)).select('role accountStatus').lean();
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(401, 'Invalid or inactive account', 'UNAUTHENTICATED');
  }
  const idleTimeoutMs = getAdminIdleTimeoutMs();
  if (user.role !== 'admin') {
    return { recorded: false, idleTimeoutMs: null };
  }
  if (!sid) {
    throw new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED');
  }
  const now = new Date();
  const minValidActivityAt = new Date(now.getTime() - idleTimeoutMs);
  const throttleMs = Math.min(30_000, Math.floor(idleTimeoutMs / 4));
  const session = await RefreshSession.findOne({ sessionId: sid, user: user._id });
  if (!session || session.revokedAt || new Date(session.expiresAt).getTime() <= now.getTime()) {
    throw new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED');
  }
  const lastActiveMs = session.lastActivityAt ? new Date(session.lastActivityAt).getTime() : 0;
  if (!lastActiveMs || now.getTime() - lastActiveMs > idleTimeoutMs) {
    await RefreshSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now } });
    throw new AppError(401, ADMIN_IDLE_EXPIRED_MESSAGE, 'ADMIN_SESSION_IDLE_EXPIRED');
  }

  if (now.getTime() - lastActiveMs >= throttleMs) {
    const updated = await RefreshSession.findOneAndUpdate(
      {
        _id: session._id,
        revokedAt: null,
        expiresAt: { $gt: now },
        lastActivityAt: { $gte: minValidActivityAt },
      },
      { $set: { lastActivityAt: now } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      throw new AppError(401, ADMIN_IDLE_EXPIRED_MESSAGE, 'ADMIN_SESSION_IDLE_EXPIRED');
    }
    return { recorded: true, idleTimeoutMs, lastActivityAt: now.toISOString() };
  }
  return { recorded: true, idleTimeoutMs, lastActivityAt: new Date(lastActiveMs).toISOString() };
}

export async function logout(refreshToken?: string, sid?: string, userId?: string) {
  const now = new Date();
  if (refreshToken) {
    try {
      const tokenHash = hashSha256(refreshToken);
      await RefreshSession.updateOne({ hashedRefreshToken: tokenHash, revokedAt: null }, { $set: { revokedAt: now } });
      try {
        const decoded = verifyRefreshToken(refreshToken);
        if (decoded?.sid) {
          await RefreshSession.updateOne({ sessionId: decoded.sid, revokedAt: null }, { $set: { revokedAt: now } });
        }
      } catch {
        // Ignore expired/malformed token decode on logout
      }
    } catch {}
  }
  if (sid && userId) {
    await RefreshSession.updateOne({ sessionId: sid, user: new mongoose.Types.ObjectId(userId), revokedAt: null }, { $set: { revokedAt: now } }).catch(() => undefined);
  }
  return { ok: true };
}

export async function getMe(userId: string) {
  const user = await User.findById(new mongoose.Types.ObjectId(userId));
  if (!user) throw new AppError(404, 'User not found.');
  return safeUser(user);
}

export async function updateMe(userId: string, input: { name?: string; phone?: string; addresses?: any[] }) {
  const user = await User.findById(new mongoose.Types.ObjectId(userId));
  if (!user) throw new AppError(404, 'User not found.');
  if (typeof input.name === 'string' && input.name.trim()) user.name = input.name.trim().slice(0, 120);
  if (typeof input.phone === 'string') user.phone = input.phone.trim().slice(0, 24);

  if (input.addresses !== undefined) {
    if (!Array.isArray(input.addresses) || input.addresses.length > 5) {
      throw new AppError(400, 'Please provide a valid delivery address.', 'VALIDATION_ERROR');
    }
    (user as any).addresses = input.addresses.slice(0, 5).map((raw: any) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new AppError(400, 'Please provide a valid delivery address.', 'VALIDATION_ERROR');
      }
      return {
        label: String(raw.label || 'Default').slice(0, 40),
        name: String(raw.name || user.name || '').slice(0, 120),
        phone: String(raw.phone || user.phone || '').slice(0, 24),
        line1: String(raw.line1 || '').trim().slice(0, 300),
        line2: String(raw.line2 || '').trim().slice(0, 300),
        city: String(raw.city || '').trim().slice(0, 120),
        state: String(raw.state || '').trim().slice(0, 120),
        postalCode: String(raw.postalCode || '').trim().slice(0, 40),
        country: String(raw.country || 'Pakistan').slice(0, 80),
        isDefault: Boolean(raw.isDefault),
      };
    });
  }
  await user.save();
  return safeUser(user);
}

export async function forgotPassword(emailRaw: string, ip?: string) {
  const email = normalizeEmail(emailRaw);
  const allowed = await enforceOtpRateLimits({ purpose: 'password_reset', email, ip, emailLimit: 5, ipLimit: 20, generic: true });
  if (!allowed) return { message: 'If an account exists for this email, a reset link has been sent.' };
  const sendLock = await acquireOtpSendLock('password_reset', email);
  if (!sendLock) return { message: 'If an account exists for this email, a reset link has been sent.' };
  try {
  const user = await User.findOne({ normalizedEmail: email });
  if (!user) return { message: 'If an account exists for this email, a reset link has been sent.' };
  const last = await EmailOtpChallenge.findOne({ email, purpose: 'password_reset', consumedAt: null }).sort({ createdAt: -1 });
  if (last && last.resendAvailableAt.getTime() > Date.now()) {
    return { message: 'If an account exists for this email, a reset link has been sent.' };
  }
  const token = generateToken(32);
  const challenge = await EmailOtpChallenge.create({ email, purpose: 'password_reset', hashedOtp: hashSha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS), attempts: 0, maxAttempts: 5, resendAvailableAt: new Date(Date.now() + RESEND_MS), consumedAt: null });
  const link = `${storePageUrl('/reset-password')}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  try {
    await sendPasswordResetEmail(email, user.name, link, `password-reset:${challenge._id}`);
  } catch (error) {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id });
    console.error('[mail] password reset delivery failed');
  }
  return { message: 'If an account exists for this email, a reset link has been sent.' };
  } finally {
    await releaseOtpSendLock(sendLock);
  }
}

export async function resetPassword(input: { email: string; token: string; password: string; ip?: string }) {
  const email = normalizeEmail(input.email);
  const allowed = await enforceOtpRateLimits({ purpose: 'password_reset', action: 'verify', email, ip: input.ip, emailLimit: 10, ipLimit: 30, windowMs: 15 * 60 * 1000, generic: true });
  if (!allowed) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_INVALID');
  const challenge = await EmailOtpChallenge.findOne({ email, purpose: 'password_reset', consumedAt: null }).sort({ createdAt: -1 });
  if (!challenge) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_INVALID');
  if (challenge.expiresAt.getTime() < Date.now()) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_EXPIRED');
  if (challenge.attempts >= (challenge.maxAttempts || 5)) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_ATTEMPTS');
  if (!hashesEqual(String((challenge as any).hashedOtp), hashSha256(input.token))) {
    await EmailOtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: challenge.maxAttempts || 5 } }, { $inc: { attempts: 1 } });
    throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_INVALID');
  }
  const claimed = await EmailOtpChallenge.findOneAndUpdate(
    { _id: challenge._id, email, purpose: 'password_reset', consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: challenge.maxAttempts || 5 } },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!claimed) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_INVALID');
  const user = await User.findOne({ normalizedEmail: email });
  if (!user) throw new AppError(400, 'Reset link is invalid or expired.', 'RESET_INVALID');
  (user as any).passwordHash = await bcrypt.hash(input.password, 12);
  await user.save();
  await RefreshSession.updateMany({ user: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  try {
    await sendPasswordResetConfirmation(email, user.name);
  } catch {
    console.error('[mail] password-change confirmation failed');
  }
  return { message: 'Password updated successfully. Please sign in.' };
}



