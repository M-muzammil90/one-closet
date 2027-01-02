import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Color } from '../models/Color.js';
import { AppError, ok, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';
import { colorCreateSchema, colorListSchema, colorUpdateSchema } from '../validators/catalog2.validators.js';
import { idParamSchema } from '../validators/catalog.validators.js';

const r = Router();
function normalizeHex(hex: string) {
  const v = String(hex || '').trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v)) throw new AppError(400, 'Invalid color hex code.');
  return v.toUpperCase();
}

r.get('/', validate(colorListSchema), async (req, res) => {
  const filter: any = {};
  if (req.query.active === 'true') filter.active = true;
  const items = await Color.find(filter).sort({ displayOrder: 1, name: 1 });
  return ok(res, { items });
});

r.post('/', requireAuth, requireAdmin, validate(colorCreateSchema), async (req, res) => {
  const name = String(req.body.name || '').trim();
  const hex = normalizeHex(req.body.hex);
  const slug = slugifyText(req.body.slug || name);
  const exists = await Color.findOne({ slug });
  if (exists) throw new AppError(409, 'Color slug already exists.');
  const item = await Color.create({
    name: name.slice(0, 60), slug, hex,
    swatchImage: String(req.body.swatchImage || '').trim(),
    swatchImagePublicId: String(req.body.swatchImagePublicId || '').trim(),
    active: req.body.active !== false,
    displayOrder: Number.isFinite(Number(req.body.displayOrder)) ? Math.floor(Number(req.body.displayOrder)) : 0,
  });
  return ok(res, { item }, 201);
});

r.patch('/:id', requireAuth, requireAdmin, validate(colorUpdateSchema), async (req, res) => {
  const id = asObjectId(p(req.params.id as any), 'color id');
  const existing = await Color.findById(id);
  if (!existing) throw new AppError(404, 'Color not found.');
  const payload: any = {};
  if (req.body.name !== undefined) payload.name = String(req.body.name || '').trim().slice(0, 60);
  if (req.body.slug !== undefined || payload.name) {
    payload.slug = slugifyText(req.body.slug || payload.name || existing.name);
    const dup = await Color.findOne({ slug: payload.slug, _id: { $ne: id } });
    if (dup) throw new AppError(409, 'Color slug already exists.');
  }
  if (req.body.hex !== undefined) payload.hex = normalizeHex(req.body.hex);
  if (req.body.swatchImage !== undefined) payload.swatchImage = String(req.body.swatchImage || '').trim();
  if (req.body.swatchImagePublicId !== undefined) payload.swatchImagePublicId = String(req.body.swatchImagePublicId || '').trim();
  if (req.body.active !== undefined) payload.active = Boolean(req.body.active);
  if (req.body.displayOrder !== undefined) payload.displayOrder = Math.floor(Number(req.body.displayOrder) || 0);
  const item = await Color.findByIdAndUpdate(id, { $set: payload }, { returnDocument: 'after', runValidators: true });
  return ok(res, { item });
});

r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const id = asObjectId(p(req.params.id as any), 'color id');
  const item = await Color.findByIdAndDelete(id);
  if (!item) throw new AppError(404, 'Color not found.');
  return ok(res, { deleted: true });
});

export default r;
