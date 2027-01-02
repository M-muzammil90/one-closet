import { Request, Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as auth from '../services/auth.service.js';
import { ok } from '../utils/http.js';
import { isProd } from '../config/env.js';

function getCookieOptions(req: Request) {
  const origin = String(req.headers.origin || '').trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  let crossOrigin = false;
  if (origin && host) {
    try {
      crossOrigin = new URL(origin).host !== host;
    } catch {
      crossOrigin = false;
    }
  }
  return {
    httpOnly: true,
    secure: isProd || crossOrigin,
    sameSite: (isProd && crossOrigin ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
  };
}

function setAuthCookies(req: Request, res: Response, accessToken: string, refreshToken: string) {
  const base = getCookieOptions(req);
  res.cookie('mz_access', accessToken, { ...base, maxAge: 15 * 60 * 1000 });
  res.cookie('mz_refresh', refreshToken, { ...base, maxAge: 7 * 24 * 60 * 60 * 1000, path: '/api/v1/auth' });
}

function clearAuthCookies(req: Request, res: Response) {
  const base = getCookieOptions(req);
  res.clearCookie('mz_access', { ...base });
  res.clearCookie('mz_refresh', { ...base, path: '/api/v1/auth' });
}

export async function register(req: AuthedRequest, res: Response) {
  const result = await auth.register({ ...req.body, ip: req.ip });
  return ok(res, result, 201);
}
export async function verifyEmail(req: AuthedRequest, res: Response) {
  const result = await auth.verifyEmailOtp({ ...req.body, ip: req.ip });
  return ok(res, result);
}
export async function resendEmailOtp(req: AuthedRequest, res: Response) {
  const result = await auth.resendRegisterOtp(req.body.email, req.ip);
  return ok(res, result);
}
export async function login(req: AuthedRequest, res: Response) {
  const cartToken = (req.headers['x-cart-token'] as string) || (req.cookies?.mz_cart as string) || undefined;
  const result = await auth.login({ ...req.body, userAgent: req.headers['user-agent'] || '', ip: req.ip, cartToken });
  setAuthCookies(req, res, result.accessToken, result.refreshToken);
  return ok(res, { user: result.user, accessToken: result.accessToken });
}
export async function refresh(req: AuthedRequest, res: Response) {
  const token = req.cookies?.mz_refresh || req.body?.refreshToken;
  if (!token) {
    clearAuthCookies(req, res);
    return res.status(401).json({ ok: false, error: { message: 'No refresh session', code: 'UNAUTHENTICATED' } });
  }
  try {
    const result = await auth.refreshSession(token);
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    return ok(res, { user: result.user, accessToken: result.accessToken });
  } catch (error: any) {
    if (error?.statusCode === 401) clearAuthCookies(req, res);
    throw error;
  }
}
export async function logout(req: AuthedRequest, res: Response) {
  const token = req.cookies?.mz_refresh || req.body?.refreshToken;
  if (req.user) {
    await auth.logout(token, req.user.sid, req.user.id);
  } else {
    await auth.logout(token);
  }
  clearAuthCookies(req, res);
  return ok(res, { message: 'Logged out' });
}
export async function activity(req: AuthedRequest, res: Response) {
  const result = await auth.recordAdminActivity(req.user!.id, req.user?.sid);
  return ok(res, result);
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
  const result = await auth.forgotPassword(req.body.email, req.ip);
  return ok(res, result);
}
export async function resetPassword(req: AuthedRequest, res: Response) {
  const result = await auth.resetPassword({ ...req.body, ip: req.ip });
  return ok(res, result);
}
