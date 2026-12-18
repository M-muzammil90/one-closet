import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { Fabric } from '../models/Fabric.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { ok, p, assertNoDataUrl } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';

const r = Router();
r.get('/', async (_req, res) => { const items = await Fabric.find().sort({ displayOrder: 1, name: 1 }); return ok(res, { items }); });
r.get('/branding', async (_req, res) => { const doc = await CmsSettings.findOne({ key: 'main' }); return ok(res, { item: (doc?.settings as any)?.fabricsBranding || {} }); });
r.put('/branding', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.image, 'Branding image');
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { 'settings.fabricsBranding': req.body } }, { new: true, upsert: true });
  return ok(res, { item: (doc.settings as any)?.fabricsBranding || {} });
});
r.post('/', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.image, 'Fabric image');
  const slug = slugifyText(req.body.slug || req.body.name);
  const item = await Fabric.create({ ...req.body, slug });
  return ok(res, { item }, 201);
});
r.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.image, 'Fabric image');
  const payload = { ...req.body }; if (payload.slug) payload.slug = slugifyText(payload.slug); const item = await Fabric.findByIdAndUpdate(asObjectId(p(req.params.id as any)), payload, { new: true }); return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, async (req, res) => { await Fabric.findByIdAndDelete(asObjectId(p(req.params.id as any))); return ok(res, { deleted: true }); });
export default r;

