import jwt, { type Secret, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessPayload { sub: string; role: 'admin' | 'customer'; }
export interface RefreshPayload { sub: string; sid: string; role: 'admin' | 'customer'; }

export function signAccessToken(payload: AccessPayload): string {
  const secret: Secret = env.JWT_ACCESS_SECRET;
  const options: SignOptions = { expiresIn: '15m' };
  return jwt.sign(payload, secret, options);
}
export function signRefreshToken(payload: RefreshPayload): string {
  const secret: Secret = env.JWT_REFRESH_SECRET;
  const options: SignOptions = { expiresIn: '7d' };
  return jwt.sign(payload, secret, options);
}
export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
}
export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
}
