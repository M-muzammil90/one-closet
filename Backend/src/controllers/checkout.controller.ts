import { Request, Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as svc from '../services/checkout.service.js';
import { ok, p } from '../utils/http.js';

function ctx(req: AuthedRequest) {
  const cartToken = (req.headers['x-cart-token'] as string) || (req.cookies?.mz_cart as string) || undefined;
  return { userId: req.user?.id, cartToken };
}

export async function createIntent(req: AuthedRequest, res: Response) {
  const result = await svc.createCheckoutIntent({ ...ctx(req), ...req.body });
  return ok(res, result, 201);
}
export async function sendOtp(req: AuthedRequest, res: Response) {
  const result = await svc.sendCheckoutOtp({ ...req.body, ip: req.ip });
  return ok(res, result);
}
export async function verifyOtp(req: AuthedRequest, res: Response) {
  const result = await svc.verifyCheckoutOtpAndPlaceOrder({ ...ctx(req), ...req.body, ip: req.ip });
  return ok(res, result, result.alreadyPlaced ? 200 : 201);
}
export async function getStatus(req: AuthedRequest, res: Response) {
  const result = await svc.getCheckoutStatus(p(req.params.intentId), String(req.query.token || ''));
  return ok(res, result);
}
export async function getIntent(req: AuthedRequest, res: Response) {
  const result = await svc.getCheckoutStatus(p(req.params.intentId), String(req.query.token || ''));
  return ok(res, { intent: result });
}

