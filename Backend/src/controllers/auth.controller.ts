import { Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as auth from '../services/auth.service.js';
import { ok } from '../utils/http.js';
import { env, isProd } from '../config/env.js';

// The recommended production deployment proxies /api through the frontend
// origin, so auth cookies are first-party and can stay SameSite=Lax.
const cookieBase = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax' as const,
  path: '/',
};

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('mz_access', accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000 });
  res.cookie('mz_refresh', refreshToken, { ...cookieBase, maxAge: 7 * 24 * 60 * 60 * 1000, path: '/api/v1/auth' });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('mz_access', { ...cookieBase });
  res.clearCookie('mz_refresh', { ...cookieBase, path: '/api/v1/auth' });
}

export async function register(req: AuthedRequest, res: Response) {
  const result = await auth.register(req.body);
  return ok(res, result, 201);
}
export async function verifyEmail(req: AuthedRequest, res: Response) {
  const result = await auth.verifyEmailOtp(req.body);
  return ok(res, result);
}
export async function resendEmailOtp(req: AuthedRequest, res: Response) {
  const result = await auth.resendRegisterOtp(req.body.email);
  return ok(res, result);
}
export async function login(req: AuthedRequest, res: Response) {
  const cartToken = (req.headers['x-cart-token'] as string) || (req.cookies?.mz_cart as string) || undefined;
  const result = await auth.login({ ...req.body, userAgent: req.headers['user-agent'] || '', ip: req.ip, cartToken });
  setAuthCookies(res, result.accessToken, result.refreshToken);
  return ok(res, { user: result.user, accessToken: result.accessToken });
}
export async function refresh(req: AuthedRequest, res: Response) {
  const token = req.cookies?.mz_refresh || req.body?.refreshToken;
  if (!token) return res.status(401).json({ ok: false, error: { message: 'No refresh session', code: 'UNAUTHENTICATED' } });
  const result = await auth.refreshSession(token);
  setAuthCookies(res, result.accessToken, result.refreshToken);
  return ok(res, { user: result.user, accessToken: result.accessToken });
}
export async function logout(req: AuthedRequest, res: Response) {
  const token = req.cookies?.mz_refresh || req.body?.refreshToken;
  await auth.logout(token);
  clearAuthCookies(res);
  return ok(res, { message: 'Logged out' });
}
export async function me(req: AuthedRequest, res: Response) {
  const user = await auth.getMe(req.user!.id);
  return ok(res, { user });
}
export async function updateMe(req: AuthedRequest, res: Response) {
  const user = await auth.updateMe(req.user!.id, req.body);
  return ok(res, { user });
}
export async function forgotPassword(req: AuthedRequest, res: Response) {
  const result = await auth.forgotPassword(req.body.email);
  return ok(res, result);
}
export async function resetPassword(req: AuthedRequest, res: Response) {
  const result = await auth.resetPassword(req.body);
  return ok(res, result);
}
