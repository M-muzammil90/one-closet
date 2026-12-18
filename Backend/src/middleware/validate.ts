import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../utils/http.js';

export const validate = (schema: ZodSchema) => (req: Request, _res: Response, next: NextFunction) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });
  if (!result.success) {
    return next(new AppError(400, 'Validation failed', 'VALIDATION_ERROR', result.error.flatten()));
  }
  const data = result.data as any;
  req.body = data.body;
  req.params = data.params as any;
  // Express 5 makes req.query getter-only; mutate in place instead of reassigning.
  if (data.query && req.query) {
    for (const key of Object.keys(req.query as Record<string, unknown>)) {
      delete (req.query as Record<string, unknown>)[key];
    }
    Object.assign(req.query as Record<string, unknown>, data.query);
  }
  next();
};
