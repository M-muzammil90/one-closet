import { Router } from 'express';
import * as c from '../controllers/order.controller.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
const r = Router();
r.get('/track', c.track);
r.get('/my', requireAuth, c.myOrders);
r.get('/my/:id', requireAuth, c.myOrderById);
export default r;
