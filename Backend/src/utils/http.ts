import { Response } from 'express';

export class AppError extends Error {
  statusCode: number;
  code?: string;
  details?: unknown;
  constructor(statusCode: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function ok(res: Response, data: unknown, status = 200) {
  return res.status(status).json({ ok: true, data });
}

export function fail(res: Response, status: number, message: string, code?: string, details?: unknown) {
  return res.status(status).json({ ok: false, error: { message, code, details } });
}
export function p(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? '';
  return v ?? '';
}

export function assertNoDataUrl(value: unknown, label = 'Image') {
  if (typeof value === 'string' && value.trim().startsWith('data:')) {
    throw new AppError(400, `${label} must be uploaded via the media endpoint (Base64 data URLs cannot be stored).`, 'BASE64_FORBIDDEN');
  }
}
