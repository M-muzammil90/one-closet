import crypto from 'crypto';
import jwt, { type Secret, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessPayload { sub: string; sid?: string; role: 'admin' | 'customer'; jti?: string; }
export interface RefreshPayload { sub: string; sid: string; role: 'admin' | 'customer'; jti?: string; }

export function signAccessToken(payload: AccessPayload): string {
  const secret: Secret = env.JWT_ACCESS_SECRET;
  const options: SignOptions = { expiresIn: '15m', algorithm: 'HS256' };
  return jwt.sign({ ...payload, jti: payload.jti || crypto.randomBytes(8).toString('hex') }, secret, options);
}
export function signRefreshToken(payload: RefreshPayload): string {
  const secret: Secret = env.JWT_REFRESH_SECRET;
  const options: SignOptions = { expiresIn: '7d', algorithm: 'HS256' };
  return jwt.sign({ ...payload, jti: payload.jti || crypto.randomBytes(8).toString('hex') }, secret, options);
}
export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as AccessPayload;
}
export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }) as RefreshPayload;
}
