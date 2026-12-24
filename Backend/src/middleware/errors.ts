import { Request, Response, NextFunction } from 'express';
import { AppError, fail } from '../utils/http.js';

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'Route not found', 'NOT_FOUND'));
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err?.name === 'ZodError') {
    return fail(res, 400, 'Validation failed', 'VALIDATION_ERROR', err.flatten());
  }
  const status = err.statusCode || 500;
  const isAppError = err instanceof AppError || Boolean(err.statusCode && err.code);
  const message = status >= 500 && !isAppError ? 'Internal server error' : err.message;
  const details = status >= 500 ? undefined : err.details;
  if (status >= 500) console.error('[error]', err);
  return fail(res, status, message, err.code, details);
}
