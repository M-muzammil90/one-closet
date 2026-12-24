import { Router } from 'express';
import * as c from '../controllers/category.controller.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { categoryCreateSchema, categoryListSchema, categorySlugSchema, categoryUpdateSchema } from '../validators/catalog2.validators.js';
import { idParamSchema } from '../validators/catalog.validators.js';
const r = Router();
r.get('/', optionalAuth, validate(categoryListSchema), c.list);
r.get('/:slug', validate(categorySlugSchema), c.getBySlug);
r.post('/', requireAuth, requireAdmin, validate(categoryCreateSchema), c.create);
r.patch('/:id', requireAuth, requireAdmin, validate(categoryUpdateSchema), c.update);
r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), c.remove);
export default r;

