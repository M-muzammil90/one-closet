import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/http.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { User } from '../models/User.js';

export interface AuthedRequest extends Request {
  user?: { id: string; role: 'admin' | 'customer'; email: string; name: string };
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.mz_access as string | undefined);
    if (!token) throw new AppError(401, 'Authentication required', 'UNAUTHENTICATED');
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('name email role accountStatus emailVerified');
    if (!user || user.accountStatus !== 'active') throw new AppError(401, 'Invalid or inactive account', 'UNAUTHENTICATED');
    req.user = { id: String(user._id), role: user.role as any, email: user.email, name: user.name };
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
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('name email role accountStatus emailVerified');
    if (user && user.accountStatus === 'active') {
      req.user = { id: String(user._id), role: user.role as any, email: user.email, name: user.name };
    }
  } catch {
    // Invalid or expired optional token should fall back to guest access
  }
  return next();
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') return next(new AppError(403, 'Admin access required', 'FORBIDDEN'));
  next();
}
