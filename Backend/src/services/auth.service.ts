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
import { env } from '../config/env.js';
import { acquireOtpSendLock, enforceOtpRateLimits, releaseOtpSendLock } from './otpRateLimit.service.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RESEND_MS = 60 * 1000;

function safeUser(user: any) {
  const obj = user.toObject ? user.toObject() : user;
  delete obj.passwordHash;
  return obj;
}

async function createSession(user: any, meta?: { userAgent?: string; ip?: string }) {
  const sid = generateToken(16);
  const accessToken = signAccessToken({ sub: String(user._id), role: user.role });
  const refreshToken = signRefreshToken({ sub: String(user._id), role: user.role, sid });
  await RefreshSession.create({
    user: user._id,
    hashedRefreshToken: hashSha256(refreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    userAgent: meta?.userAgent || '',
    ip: meta?.ip || '',
  });
  return { accessToken, refreshToken };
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
  const tokenHash = hashSha256(refreshToken);
  const session = await RefreshSession.findOneAndUpdate(
    { hashedRefreshToken: tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!session) throw new AppError(401, 'Refresh session expired or revoked.', 'INVALID_REFRESH');
  const user = await User.findById((payload as any).sub);
  if (!user || (user as any).accountStatus !== 'active') throw new AppError(401, 'Account not available.', 'INVALID_REFRESH');
  const tokens = await createSession(user);
  return { user: safeUser(user), ...tokens };
}

export async function logout(refreshToken?: string) {
  if (!refreshToken) return { ok: true };
  try {
    const tokenHash = hashSha256(refreshToken);
    await RefreshSession.updateOne({ hashedRefreshToken: tokenHash, revokedAt: null }, { $set: { revokedAt: new Date() } });
  } catch {}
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
  const primaryOrigin = env.APP_BASE_URL || env.FRONTEND_URL.split(',')[0]?.trim() || '';
  const link = `${primaryOrigin.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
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



