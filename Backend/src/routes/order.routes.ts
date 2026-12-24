import { Router } from 'express';
import * as c from '../controllers/order.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { orderIdParamSchema, orderTrackSchema } from '../validators/common.validators.js';

const r = Router();
r.get('/track', validate(orderTrackSchema), c.track);
r.get('/my', requireAuth, c.myOrders);
r.get('/my/:id', requireAuth, validate(orderIdParamSchema), c.myOrderById);
export default r;
