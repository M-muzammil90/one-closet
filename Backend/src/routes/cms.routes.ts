import { Router } from 'express';
import mongoose from 'mongoose';
import { optionalAuth, requireAuth, requireAdmin, type AuthedRequest } from '../middleware/auth.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { HomepageSection } from '../models/HomepageSection.js';
import { Banner } from '../models/Banner.js';
import { Coupon } from '../models/Coupon.js';
import { Review } from '../models/Review.js';
import { Collection } from '../models/Collection.js';
import { Fabric } from '../models/Fabric.js';
import { SizeGuide } from '../models/SizeGuide.js';
import { AppError, ok, p, assertNoDataUrl } from '../utils/http.js';
import { safeDeleteCloudinaryAssets } from '../utils/mediaCleanup.js';
import { asObjectId } from '../utils/db.js';
import { slugifyText } from '../utils/crypto.js';
import { validate } from '../middleware/validate.js';
import { bannerCreateSchema, bannerListSchema, bannerUpdateSchema, homepageListSchema, homepagePutSchema, navFooterPutSchema, settingsPutSchema } from '../validators/cms.validators.js';
import { idParamSchema } from '../validators/catalog.validators.js';

const r = Router();

// PUBLIC CMS reads
r.get('/homepage', optionalAuth, validate(homepageListSchema), async (req: AuthedRequest, res) => {
  const includeHidden = req.user?.role === 'admin' && req.query.all === 'true';
  const filter: any = { type: { $exists: true, $nin: ['', null] } };
  if (!includeHidden) filter.visible = { $ne: false };
  const sections = await HomepageSection.find(filter).sort({ order: 1, createdAt: 1 });
  return ok(res, { items: sections });
});
r.get('/banners', optionalAuth, validate(bannerListSchema), async (req: AuthedRequest, res) => {
  const filter: any = {};
  if (req.query.location) filter.location = req.query.location;
  const includeInactive = req.user?.role === 'admin' && req.query.all === 'true';
  if (!includeInactive) filter.active = true;
  else if (req.query.active === 'false') filter.active = false;
  else if (req.query.active === 'true') filter.active = true;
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
r.put('/homepage', requireAuth, requireAdmin, validate(homepagePutSchema), async (req, res) => {
  const sections = Array.isArray(req.body.sections) ? req.body.sections : [];
  const session = await mongoose.startSession();
  let docs: any[] = [];
  try {
    await session.withTransaction(async () => {
      await HomepageSection.deleteMany({}, { session });
      docs = await HomepageSection.insertMany(sections.map((s: any, idx: number) => ({
        key: s.key || s.id || '',
        type: s.type,
        label: s.label || '',
        visible: s.visible !== false,
        order: s.order ?? idx + 1,
        content: s.content ?? s,
      })), { session, ordered: true });
    });
  } finally {
    await session.endSession();
  }
  return ok(res, { items: docs });
});
r.post('/banners', requireAuth, requireAdmin, validate(bannerCreateSchema), async (req, res) => {
  assertNoDataUrl(req.body.desktopImage, 'Desktop banner image');
  assertNoDataUrl(req.body.mobileImage, 'Mobile banner image');
  assertNoDataUrl(req.body.image, 'Banner image');
  const item = await Banner.create(req.body);
  return ok(res, { item }, 201);
});
r.patch('/banners/:id', requireAuth, requireAdmin, validate(bannerUpdateSchema), async (req, res) => {
  assertNoDataUrl(req.body.desktopImage, 'Desktop banner image');
  assertNoDataUrl(req.body.mobileImage, 'Mobile banner image');
  assertNoDataUrl(req.body.image, 'Banner image');
  const id = asObjectId(p(req.params.id as any));
  const existing = await Banner.findById(id) as any;
  if (!existing) throw new AppError(404, 'Banner not found.');
  const item = await Banner.findByIdAndUpdate(id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!item) throw new AppError(404, 'Banner not found.');
  const oldAssets: Array<{ url?: string; publicId?: string }> = [];
  if (existing.desktopImagePublicId && req.body.desktopImagePublicId !== undefined && req.body.desktopImagePublicId !== existing.desktopImagePublicId) {
    oldAssets.push({ url: existing.desktopImage, publicId: existing.desktopImagePublicId });
  }
  if (existing.mobileImagePublicId && req.body.mobileImagePublicId !== undefined && req.body.mobileImagePublicId !== existing.mobileImagePublicId) {
    oldAssets.push({ url: existing.mobileImage, publicId: existing.mobileImagePublicId });
  }
  if (oldAssets.length > 0) await safeDeleteCloudinaryAssets(oldAssets);
  return ok(res, { item });
});
r.delete('/banners/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const deleted: any = await Banner.findByIdAndDelete(asObjectId(p(req.params.id as any)));
  if (!deleted) throw new AppError(404, 'Banner not found.');
  await safeDeleteCloudinaryAssets([
    { url: deleted.desktopImage, publicId: deleted.desktopImagePublicId },
    { url: deleted.mobileImage, publicId: deleted.mobileImagePublicId },
  ]);
  return ok(res, { deleted: true });
});

r.put('/settings', requireAuth, requireAdmin, validate(settingsPutSchema), async (req, res) => {
  const prev: any = await CmsSettings.findOne({ key: 'main' });
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { ...req.body, key: 'main' } }, { returnDocument: 'after', upsert: true });
  const prevBrand = prev?.branding || {};
  const nextBrand = req.body?.branding || {};
  const oldAssets: Array<{ url?: string; publicId?: string }> = [];
  if (prevBrand.logoPublicId && nextBrand.logoPublicId !== undefined && nextBrand.logoPublicId !== prevBrand.logoPublicId) {
    oldAssets.push({ url: prevBrand.logoUrl, publicId: prevBrand.logoPublicId });
  }
  if (prevBrand.faviconPublicId && nextBrand.faviconPublicId !== undefined && nextBrand.faviconPublicId !== prevBrand.faviconPublicId) {
    oldAssets.push({ url: prevBrand.faviconUrl, publicId: prevBrand.faviconPublicId });
  }
  if (oldAssets.length > 0) await safeDeleteCloudinaryAssets(oldAssets);
  return ok(res, { item: doc });
});
r.put('/navigation', requireAuth, requireAdmin, validate(navFooterPutSchema), async (req, res) => {
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { navigation: req.body.items || [] } }, { returnDocument: 'after', upsert: true });
  return ok(res, { items: doc.navigation });
});
r.put('/footer', requireAuth, requireAdmin, validate(navFooterPutSchema), async (req, res) => {
  const doc = await CmsSettings.findOneAndUpdate({ key: 'main' }, { $set: { footer: req.body.items || [] } }, { returnDocument: 'after', upsert: true });
  return ok(res, { items: doc.footer });
});

export default r;


