import { Router } from 'express';
import * as c from '../controllers/cart.controller.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { cartItemAddSchema, cartItemUpdateSchema } from '../validators/common.validators.js';

const r = Router();
r.use(optionalAuth);
r.get('/', c.getCart);
r.post('/items', validate(cartItemAddSchema), c.addItem);
r.patch('/items/:id', validate(cartItemUpdateSchema), c.updateItem);
r.delete('/items/:id', c.removeItem);
r.delete('/', c.clear);
export default r;
