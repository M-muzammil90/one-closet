import { Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as svc from '../services/wishlist.service.js';
import { ok, p } from '../utils/http.js';
export async function getMine(req: AuthedRequest, res: Response) { return ok(res, { wishlist: await svc.getWishlist(req.user!.id) }); }
export async function add(req: AuthedRequest, res: Response) { return ok(res, { wishlist: await svc.addToWishlist(req.user!.id, p(req.params.productId)) }, 201); }
export async function remove(req: AuthedRequest, res: Response) { return ok(res, { wishlist: await svc.removeFromWishlist(req.user!.id, p(req.params.productId)) }); }
export async function clear(req: AuthedRequest, res: Response) { return ok(res, { wishlist: await svc.clearWishlist(req.user!.id) }); }

