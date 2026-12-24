import { Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as svc from '../services/category.service.js';
import { ok, p } from '../utils/http.js';

export async function list(req: AuthedRequest, res: Response) { return ok(res, { items: await svc.listCategories(req.query, req.user?.role === 'admin') }); }
export async function getBySlug(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.getCategoryBySlug(p(req.params.slug)) }); }
export async function create(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.createCategory(req.body) }, 201); }
export async function update(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.updateCategory(p(req.params.id), req.body) }); }
export async function remove(req: AuthedRequest, res: Response) { return ok(res, await svc.deleteCategory(p(req.params.id))); }
