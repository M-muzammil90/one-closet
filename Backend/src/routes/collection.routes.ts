import { Router } from 'express';
import { optionalAuth, requireAuth, requireAdmin, type AuthedRequest } from '../middleware/auth.js';
import { Collection } from '../models/Collection.js';
import { Product } from '../models/Product.js';
import { AppError, ok, p, assertNoDataUrl } from '../utils/http.js';
import { safeDeleteCloudinaryAssets } from '../utils/mediaCleanup.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';
import { idParamSchema } from '../validators/catalog.validators.js';
const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid product id');
const slugSchema = z.object({ params: z.object({ slug: z.string().trim().min(1).max(140) }).strict(), body: z.any().optional(), query: z.object({}).optional() });
export const collectionUpdateSchema = z.object({ body: z.object({ title: z.string().trim().min(1).max(160).optional(), slug: z.string().trim().max(160).optional(), subtitle: z.string().max(240).optional(), description: z.string().max(4000).optional(), image: z.string().url().max(1000).optional().or(z.literal('')), imagePublicId: z.string().max(300).optional(), productIds: z.array(objectId).max(500).optional(), featured: z.boolean().optional(), visible: z.boolean().optional(), displayOrder: z.coerce.number().int().optional() }).strict().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict().optional(), query: z.object({}).optional() });
export const collectionCreateSchema = z.object({ body: z.object({ title: z.string().trim().min(1).max(160), slug: z.string().trim().max(160).optional(), subtitle: z.string().max(240).optional().default(''), description: z.string().max(4000).optional().default(''), image: z.string().url().max(1000).optional().or(z.literal('')).default(''), imagePublicId: z.string().max(300).optional().default(''), productIds: z.array(objectId).max(500).optional().default([]), featured: z.boolean().optional().default(false), visible: z.boolean().optional().default(true), displayOrder: z.coerce.number().int().optional().default(0) }).strict(), params: z.object({}).optional(), query: z.object({}).optional() });
export const collectionListSchema = z.object({
  body: z.any().optional(),
  params: z.object({}).optional(),
  query: z.object({ all: z.enum(['true', 'false']).optional() }).strict(),
});

async function normalizeProductIds(productIds: string[] | undefined) {
  const ids = [...new Set(productIds || [])];
  if (ids.length === 0) return ids;
  const found = await Product.countDocuments({ _id: { $in: ids } });
  if (found !== ids.length) throw new AppError(400, 'One or more selected products were not found.');
  return ids;
}

const r = Router();
r.get('/', optionalAuth, validate(collectionListSchema), async (req: AuthedRequest, res) => {
  const includeHidden = req.user?.role === 'admin' && req.query.all === 'true';
  const filter = includeHidden ? {} : { visible: true };
  const items = await Collection.find(filter).sort({ displayOrder: 1, createdAt: -1 });
  return ok(res, { items });
});
r.get('/:slug', optionalAuth, validate(slugSchema), async (req: AuthedRequest, res) => {
  const filter = { slug: p(req.params.slug as any).toLowerCase(), ...(req.user?.role === 'admin' ? {} : { visible: true }) };
  const item = await Collection.findOne(filter);
  if (!item) throw new AppError(404, 'Collection not found.');
  return ok(res, { item });
});
r.post('/', requireAuth, requireAdmin, validate(collectionCreateSchema), async (req, res) => {
  assertNoDataUrl(req.body.image, 'Collection image');
  const slug = slugifyText(req.body.slug || req.body.title);
  const productIds = await normalizeProductIds(req.body.productIds);
  try {
    const item = await Collection.create({ ...req.body, slug, productIds });
    return ok(res, { item }, 201);
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Collection slug already exists.');
    throw error;
  }
});
r.patch('/:id', requireAuth, requireAdmin, validate(collectionUpdateSchema), async (req, res) => {
  assertNoDataUrl(req.body.image, 'Collection image');
  const id = asObjectId(p(req.params.id as any));
  const existing = await Collection.findById(id);
  if (!existing) throw new AppError(404, 'Collection not found.');
  const payload = { ...req.body };
  if (payload.slug) payload.slug = slugifyText(payload.slug);
  if (payload.productIds !== undefined) payload.productIds = await normalizeProductIds(payload.productIds);
  let item;
  try {
    item = await Collection.findByIdAndUpdate(id, { $set: payload }, { returnDocument: 'after', runValidators: true });
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Collection slug already exists.');
    throw error;
  }
  if (!item) throw new AppError(404, 'Collection not found.');
  if (existing?.imagePublicId && payload.imagePublicId !== undefined && payload.imagePublicId !== existing.imagePublicId) {
    await safeDeleteCloudinaryAssets([{ url: existing.image, publicId: existing.imagePublicId }]);
  }
  return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const deleted = await Collection.findByIdAndDelete(asObjectId(p(req.params.id as any)));
  if (!deleted) throw new AppError(404, 'Collection not found.');
  if (deleted?.imagePublicId) await safeDeleteCloudinaryAssets([{ url: deleted.image, publicId: deleted.imagePublicId }]);
  return ok(res, { deleted: true });
});
export default r;


