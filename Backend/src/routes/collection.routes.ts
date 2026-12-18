import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { Collection } from '../models/Collection.js';
import { ok, p, assertNoDataUrl } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';

const r = Router();
r.get('/', async (_req, res) => { const items = await Collection.find().sort({ displayOrder: 1, createdAt: -1 }); return ok(res, { items }); });
r.get('/:slug', async (req, res) => { const item = await Collection.findOne({ slug: p(req.params.slug as any).toLowerCase() }); return ok(res, { item }); });
r.post('/', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.image, 'Collection image');
  const slug = slugifyText(req.body.slug || req.body.title);
  const item = await Collection.create({ ...req.body, slug });
  return ok(res, { item }, 201);
});
r.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.image, 'Collection image');
  const payload = { ...req.body };
  if (payload.slug) payload.slug = slugifyText(payload.slug);
  const item = await Collection.findByIdAndUpdate(asObjectId(p(req.params.id as any)), payload, { new: true });
  return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, async (req, res) => { await Collection.findByIdAndDelete(asObjectId(p(req.params.id as any))); return ok(res, { deleted: true }); });
export default r;

