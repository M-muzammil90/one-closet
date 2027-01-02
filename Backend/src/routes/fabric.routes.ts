import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { Fabric } from '../models/Fabric.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { AppError, ok, p, assertNoDataUrl } from '../utils/http.js';
import { safeDeleteCloudinaryAssets } from '../utils/mediaCleanup.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';
import { idParamSchema } from '../validators/catalog.validators.js';
const brandingSchema = z.object({ body: z.object({ image: z.string().url().max(1000).optional().or(z.literal('')), imagePublicId: z.string().max(300).optional(), title: z.string().max(200).optional(), subtitle: z.string().max(300).optional(), description: z.string().max(2000).optional() }).strict(), params:z.object({}).optional(), query:z.object({}).optional() });
const createSchema = z.object({ body: z.object({
  name: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(160).optional(),
  category: z.string().max(80).optional().default(''),
  weightGsm: z.string().max(80).optional().default(''),
  composition: z.string().max(300).optional().default(''),
  feel: z.string().max(300).optional().default(''),
  season: z.string().max(120).optional().default(''),
  careSummary: z.string().max(500).optional().default(''),
  description: z.string().max(4000).optional().default(''),
  price: z.coerce.number().finite().min(0).optional().default(0),
  salePrice: z.coerce.number().finite().min(0).nullable().optional().default(null),
  image: z.string().url().max(1000).optional().or(z.literal('')).default(''),
  imagePublicId: z.string().max(300).optional().default(''),
  imagePreset: z.enum(['center', 'top', 'bottom', 'left', 'right', 'upper-body', 'lower-body', 'hero-left-space', 'hero-woman', 'hero-man', 'brand-left', 'brand-center', 'brand-right', 'detail-chest', 'detail-waist']).optional().default('center'),
  swatchHex: z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/).optional().default('#ccc'),
  featured: z.boolean().optional().default(false),
  approvedForHome: z.boolean().optional().default(false),
  visible: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().optional().default(0),
}).strict(), params:z.object({}).optional(), query:z.object({}).optional() });
const updateSchema = z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict(), body: createSchema.shape.body.partial().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), query:z.object({}).optional() });

const r = Router();
r.get('/', async (_req, res) => { const items = await Fabric.find().sort({ displayOrder: 1, name: 1 }); return ok(res, { items }); });
r.get('/branding', async (_req, res) => { const doc = await CmsSettings.findOne({ key: 'main' }); return ok(res, { item: (doc?.settings as any)?.fabricsBranding || {} }); });
r.put('/branding', requireAuth, requireAdmin, validate(brandingSchema), async (req, res) => {
  assertNoDataUrl(req.body.image, 'Branding image');
  const prevDoc = await CmsSettings.findOne({ key: 'main' });
  const prevBranding = (prevDoc?.settings as any)?.fabricsBranding || {};
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { 'settings.fabricsBranding': req.body } }, { returnDocument: 'after', upsert: true });
  if (prevBranding.imagePublicId && req.body.imagePublicId !== undefined && req.body.imagePublicId !== prevBranding.imagePublicId) {
    await safeDeleteCloudinaryAssets([{ url: prevBranding.image, publicId: prevBranding.imagePublicId }]);
  }
  return ok(res, { item: (doc.settings as any)?.fabricsBranding || {} });
});
r.post('/', requireAuth, requireAdmin, validate(createSchema), async (req, res) => {
  assertNoDataUrl(req.body.image, 'Fabric image');
  const slug = slugifyText(req.body.slug || req.body.name);
  if (!slug) throw new AppError(400, 'A valid fabric slug is required.');
  if (req.body.salePrice != null && Number(req.body.salePrice) >= Number(req.body.price)) {
    throw new AppError(400, 'Sale price must be lower than regular price.');
  }
  try {
    const item = await Fabric.create({ ...req.body, slug });
    return ok(res, { item }, 201);
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Fabric slug already exists.');
    throw error;
  }
});
r.patch('/:id', requireAuth, requireAdmin, validate(updateSchema), async (req, res) => {
  assertNoDataUrl(req.body.image, 'Fabric image');
  const id = asObjectId(p(req.params.id as any));
  const existing = await Fabric.findById(id);
  if (!existing) throw new AppError(404, 'Fabric not found.');
  const payload = { ...req.body }; if (payload.slug) payload.slug = slugifyText(payload.slug);
  const nextPrice = payload.price ?? existing.price;
  const nextSalePrice = payload.salePrice === undefined ? existing.salePrice : payload.salePrice;
  if (nextSalePrice != null && Number(nextSalePrice) >= Number(nextPrice)) {
    throw new AppError(400, 'Sale price must be lower than regular price.');
  }
  let item;
  try {
    item = await Fabric.findByIdAndUpdate(id, { $set: payload }, { returnDocument: 'after', runValidators: true });
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Fabric slug already exists.');
    throw error;
  }
  if (!item) throw new AppError(404, 'Fabric not found.');
  if (existing?.imagePublicId && payload.imagePublicId !== undefined && payload.imagePublicId !== existing.imagePublicId) {
    await safeDeleteCloudinaryAssets([{ url: existing.image, publicId: existing.imagePublicId }]);
  }
  return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const deleted = await Fabric.findByIdAndDelete(asObjectId(p(req.params.id as any)));
  if (!deleted) throw new AppError(404, 'Fabric not found.');
  if (deleted.imagePublicId) await safeDeleteCloudinaryAssets([{ url: deleted.image, publicId: deleted.imagePublicId }]);
  return ok(res, { deleted: true });
});
export default r;

