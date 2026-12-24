import { Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as svc from '../services/product.service.js';
import { ok, p } from '../utils/http.js';

export async function list(req: AuthedRequest, res: Response) {
  const isAdmin = req.user?.role === 'admin';
  return ok(res, await svc.listProducts(req.query, isAdmin));
}
export async function getBySlug(req: AuthedRequest, res: Response) {
  const isAdmin = req.user?.role === 'admin';
  return ok(res, { item: await svc.getProductBySlug(p(req.params.slug), isAdmin) });
}
export async function getById(req: AuthedRequest, res: Response) {
  return ok(res, { item: await svc.getProductById(p(req.params.id)) });
}
export async function create(req: AuthedRequest, res: Response) {
  return ok(res, { item: await svc.createProduct(req.body) }, 201);
}
export async function update(req: AuthedRequest, res: Response) {
  return ok(res, { item: await svc.updateProduct(p(req.params.id), req.body) });
}
export async function updateVariantStock(req: AuthedRequest, res: Response) {
  return ok(res, { item: await svc.updateVariantStock(p(req.params.id), p(req.params.variantId), req.body.stock, { actorUserId: req.user?.id, reason: req.body.reason }) });
}
export async function remove(req: AuthedRequest, res: Response) {
  return ok(res, await svc.deleteProduct(p(req.params.id)));
}

export async function updateProductInventoryStock(
  req: AuthedRequest,
  res: Response
) {
  const item = await svc.updateProductInventoryStock(
    p(req.params.id),
    req.body.stock,
    {
      actorUserId: req.user?.id,
      reason: req.body.reason,
    }
  );

  return ok(res, { item });
}



