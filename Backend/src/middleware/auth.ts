import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/http.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { User } from '../models/User.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { ADMIN_IDLE_EXPIRED_MESSAGE, getAdminIdleTimeoutMs } from '../services/auth.service.js';

export interface AuthedRequest extends Request {
  user?: { id: string; sid?: string; role: 'admin' | 'customer'; email: string; name: string };
}

async function resolveAuthenticatedUser(token: string) {
  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub).select('name email role accountStatus emailVerified');
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(401, 'Invalid or inactive account', 'UNAUTHENTICATED');
  }
  if (!payload.sid) {
    throw new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED');
  }
  const now = new Date();
  const session = await RefreshSession.findOne({ sessionId: payload.sid, user: user._id })
    .select('revokedAt expiresAt lastActivityAt sessionId')
    .lean();
  if (!session || session.revokedAt || new Date(session.expiresAt).getTime() <= now.getTime()) {
    throw new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED');
  }
  if (user.role === 'admin') {
    const idleTimeoutMs = getAdminIdleTimeoutMs();
    const lastActiveMs = session.lastActivityAt ? new Date(session.lastActivityAt).getTime() : 0;
    if (!lastActiveMs || now.getTime() - lastActiveMs > idleTimeoutMs) {
      await RefreshSession.updateOne(
        { _id: session._id, revokedAt: null },
        { $set: { revokedAt: now } }
      );
      throw new AppError(401, ADMIN_IDLE_EXPIRED_MESSAGE, 'ADMIN_SESSION_IDLE_EXPIRED');
    }
  }
  return { id: String(user._id), sid: payload.sid, role: user.role as 'admin' | 'customer', email: user.email, name: user.name };
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.mz_access as string | undefined);
    if (!token) throw new AppError(401, 'Authentication required', 'UNAUTHENTICATED');
    req.user = await resolveAuthenticatedUser(token);
    next();
  } catch (err: any) {
    if (err?.name === 'TokenExpiredError' || err?.name === 'JsonWebTokenError') {
      return next(new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED'));
    }
    next(err);
  }
}

export async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.mz_access as string | undefined);
    if (!token) return next();
    req.user = await resolveAuthenticatedUser(token);
  } catch {
    // Invalid, expired, or idle-expired optional token falls back to guest access
  }
  return next();
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') return next(new AppError(403, 'Admin access required', 'FORBIDDEN'));
  next();
}
