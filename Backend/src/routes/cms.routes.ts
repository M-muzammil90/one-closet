import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { HomepageSection } from '../models/HomepageSection.js';
import { Banner } from '../models/Banner.js';
import { Coupon } from '../models/Coupon.js';
import { Review } from '../models/Review.js';
import { Collection } from '../models/Collection.js';
import { Fabric } from '../models/Fabric.js';
import { SizeGuide } from '../models/SizeGuide.js';
import { ok, p, assertNoDataUrl } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';

const r = Router();

// PUBLIC CMS reads
r.get('/homepage', async (_req, res) => {
  const sections = await HomepageSection.find({ type: { $exists: true, $nin: ['', null] } }).sort({ order: 1, createdAt: 1 });
  return ok(res, { items: sections });
});
r.get('/banners', async (req, res) => {
  const filter: any = {};
  if (req.query.location) filter.location = req.query.location;
  if (req.query.active === 'true') filter.active = true;
  const items = await Banner.find(filter).sort({ displayOrder: 1, createdAt: -1 });
  return ok(res, { items });
});
r.get('/settings', async (_req, res) => {
  let doc = await CmsSettings.findOne({ key: 'main' });
  if (!doc) doc = await CmsSettings.create({ key: 'main' });
  return ok(res, { item: doc });
});
r.get('/navigation', async (_req, res) => {
  let doc = await CmsSettings.findOne({ key: 'main' });
  if (!doc) doc = await CmsSettings.create({ key: 'main' });
  return ok(res, { items: doc.navigation || [] });
});
r.get('/footer', async (_req, res) => {
  let doc = await CmsSettings.findOne({ key: 'main' });
  if (!doc) doc = await CmsSettings.create({ key: 'main' });
  return ok(res, { items: doc.footer || [] });
});

// ADMIN CMS writes
r.put('/homepage', requireAuth, requireAdmin, async (req, res) => {
  const sections = Array.isArray(req.body.sections) ? req.body.sections : [];
  // replace strategy for simplicity
  await HomepageSection.deleteMany({});
  const docs = await HomepageSection.insertMany(sections.map((s: any, idx: number) => ({
    key: s.key || s.id || '',
    type: s.type,
    label: s.label || '',
    visible: s.visible !== false,
    order: s.order ?? idx + 1,
    content: s.content ?? s,
  })));
  return ok(res, { items: docs });
});
r.post('/banners', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.desktopImage, 'Desktop banner image');
  assertNoDataUrl(req.body.mobileImage, 'Mobile banner image');
  assertNoDataUrl(req.body.image, 'Banner image');
  const item = await Banner.create(req.body);
  return ok(res, { item }, 201);
});
r.patch('/banners/:id', requireAuth, requireAdmin, async (req, res) => {
  assertNoDataUrl(req.body.desktopImage, 'Desktop banner image');
  assertNoDataUrl(req.body.mobileImage, 'Mobile banner image');
  assertNoDataUrl(req.body.image, 'Banner image');
  const item = await Banner.findByIdAndUpdate(asObjectId(p(req.params.id as any)), req.body, { new: true });
  return ok(res, { item });
});
r.delete('/banners/:id', requireAuth, requireAdmin, async (req, res) => { await Banner.findByIdAndDelete(asObjectId(p(req.params.id as any))); return ok(res, { deleted: true }); });

r.put('/settings', requireAuth, requireAdmin, async (req, res) => {
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { ...req.body, key: 'main' } }, { new: true, upsert: true });
  return ok(res, { item: doc });
});
r.put('/navigation', requireAuth, requireAdmin, async (req, res) => {
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { navigation: req.body.items || [] } }, { new: true, upsert: true });
  return ok(res, { items: doc.navigation });
});
r.put('/footer', requireAuth, requireAdmin, async (req, res) => {
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { footer: req.body.items || [] } }, { new: true, upsert: true });
  return ok(res, { items: doc.footer });
});

export default r;


