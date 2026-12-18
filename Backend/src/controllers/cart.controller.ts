import { Request, Response } from 'express';
import * as svc from '../services/cart.service.js';
import { ok, p } from '../utils/http.js';
import { AuthedRequest } from '../middleware/auth.js';

function ctx(req: AuthedRequest) {
  const cartToken = (req.headers['x-cart-token'] as string) || (req.cookies?.mz_cart as string) || undefined;
  return { userId: req.user?.id, cartToken };
}
export async function getCart(req: AuthedRequest, res: Response) { return ok(res, { cart: await svc.getCart(ctx(req)) }); }
export async function addItem(req: AuthedRequest, res: Response) { return ok(res, { cart: await svc.addItem({ ...ctx(req), ...req.body }) }, 201); }
export async function updateItem(req: AuthedRequest, res: Response) { return ok(res, { cart: await svc.updateItem({ ...ctx(req), itemId: p(req.params.id), quantity: req.body.quantity }) }); }
export async function removeItem(req: AuthedRequest, res: Response) { return ok(res, { cart: await svc.removeItem({ ...ctx(req), itemId: p(req.params.id) }) }); }
export async function clear(req: AuthedRequest, res: Response) { return ok(res, { cart: await svc.clearCart(ctx(req)) }); }

