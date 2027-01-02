import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { SizeGuide } from '../models/SizeGuide.js';
import { AppError, ok, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/catalog.validators.js';
import { sizeGuideCreateSchema, sizeGuideUpdateSchema } from '../validators/catalog2.validators.js';
const r = Router();
r.get('/', async (_req, res) => { const items = await SizeGuide.find().sort({ createdAt: -1 }); return ok(res, { items }); });
r.post('/', requireAuth, requireAdmin, validate(sizeGuideCreateSchema), async (req, res) => { const item = await SizeGuide.create(req.body); return ok(res, { item }, 201); });
r.patch('/:id', requireAuth, requireAdmin, validate(sizeGuideUpdateSchema), async (req, res) => {
  const item = await SizeGuide.findByIdAndUpdate(asObjectId(p(req.params.id as any)), { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!item) throw new AppError(404, 'Size guide not found.');
  return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const deleted = await SizeGuide.findByIdAndDelete(asObjectId(p(req.params.id as any)));
  if (!deleted) throw new AppError(404, 'Size guide not found.');
  return ok(res, { deleted: true });
});
export default r;

