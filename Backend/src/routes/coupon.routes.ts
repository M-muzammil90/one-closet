import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Coupon } from '../models/Coupon.js';
import { ok, p, AppError } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { couponCreateSchema, couponUpdateSchema, couponValidateSchema } from '../validators/commerce.validators.js';
import { idParamSchema } from '../validators/catalog.validators.js';

const r = Router();

function normalizeCouponPayload(body: any, partial = false) {
  const out: any = {};
  if (!partial || body.code !== undefined) {
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) throw new AppError(400, 'Coupon code is required.');
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new AppError(400, 'Coupon code must be 3-30 chars (A-Z, 0-9, _ or -).');
    out.code = code;
  }
  if (!partial || body.description !== undefined) out.description = String(body.description || '').trim().slice(0, 200);

  const discountType = body.discountType !== undefined ? String(body.discountType) : undefined;
  if (!partial || discountType !== undefined) {
    if (discountType !== 'percentage' && discountType !== 'fixed') throw new AppError(400, 'Discount type must be percentage or fixed.');
    out.discountType = discountType;
  }

  const discountValue = body.discountValue !== undefined ? Number(body.discountValue) : undefined;
  if (!partial || discountValue !== undefined) {
    if (!Number.isFinite(discountValue) || (discountValue as number) < 0) throw new AppError(400, 'Discount value must be a non-negative number.');
    out.discountValue = discountValue;
  }

  const minOrder = body.minimumOrder !== undefined ? Number(body.minimumOrder ?? 0) : (partial ? undefined : 0);
  if (minOrder !== undefined) {
    if (!Number.isFinite(minOrder) || minOrder < 0) throw new AppError(400, 'Minimum order must be a non-negative number.');
    out.minimumOrder = minOrder;
  }

  if (body.maximumDiscount !== undefined) {
    const md = body.maximumDiscount === '' || body.maximumDiscount == null ? null : Number(body.maximumDiscount);
    if (md != null && (!Number.isFinite(md) || md < 0)) throw new AppError(400, 'Maximum discount must be a non-negative number.');
    out.maximumDiscount = md;
  }

  for (const field of ['usageLimit', 'perUserUsageLimit'] as const) {
    if (!partial || body[field] !== undefined) {
      const v = body[field] === undefined ? 0 : Number(body[field] ?? 0);
      if (!Number.isFinite(v) || v < 0 || !Number.isInteger(v)) throw new AppError(400, `${field} must be a non-negative integer.`);
      out[field] = v;
    }
  }

  if (body.startDate !== undefined) out.startDate = body.startDate ? new Date(body.startDate) : null;
  if (body.expiryDate !== undefined) out.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
  if (out.startDate && out.expiryDate && out.startDate >= out.expiryDate) throw new AppError(400, 'Expiry date must be later than start date.');
  if (!partial || body.active !== undefined) out.active = body.active === undefined ? true : Boolean(body.active);

  const type = out.discountType ?? body.discountType;
  const value = out.discountValue ?? body.discountValue;
  if (type === 'percentage' && Number(value) > 100) throw new AppError(400, 'Percentage discount cannot exceed 100.');
  if (type === 'fixed' && out.maximumDiscount != null && Number(out.maximumDiscount) < 0) throw new AppError(400, 'Maximum discount is invalid.');

  return out;
}

r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const items = await Coupon.find().sort({ createdAt: -1 });
  return ok(res, { items });
});

r.post('/validate', validate(couponValidateSchema), async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);
  if (!code) return ok(res, { valid: false, reason: 'Coupon code is required.' });
  if (!Number.isFinite(subtotal) || subtotal < 0) return ok(res, { valid: false, reason: 'Invalid cart subtotal.' });
  const coupon = await Coupon.findOne({ code, active: true });
  if (!coupon) return ok(res, { valid: false, reason: 'Coupon not found.' });
  const now = new Date();
  if (coupon.startDate && coupon.startDate > now) return ok(res, { valid: false, reason: 'Coupon is not active yet.' });
  if (coupon.expiryDate && coupon.expiryDate < now) return ok(res, { valid: false, reason: 'Coupon has expired.' });
  if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) return ok(res, { valid: false, reason: 'Coupon usage limit reached.' });
  if (subtotal < (coupon.minimumOrder || 0)) return ok(res, { valid: false, reason: `Minimum order is ${coupon.minimumOrder}.` });
  let discountAmount = coupon.discountType === 'percentage' ? (subtotal * coupon.discountValue) / 100 : Number(coupon.discountValue);
  if (coupon.maximumDiscount != null) discountAmount = Math.min(discountAmount, Number(coupon.maximumDiscount));
  discountAmount = Math.min(discountAmount, subtotal);
  discountAmount = Math.round(Math.max(0, discountAmount) * 100) / 100;
  return ok(res, { valid: true, coupon: { code: coupon.code, description: coupon.description, discountType: coupon.discountType, discountValue: coupon.discountValue, minimumOrder: coupon.minimumOrder, maximumDiscount: coupon.maximumDiscount, expiryDate: coupon.expiryDate }, discountAmount });
});

r.post('/', requireAuth, requireAdmin, validate(couponCreateSchema), async (req, res) => {
  const payload = normalizeCouponPayload(req.body, false);
  const exists = await Coupon.findOne({ code: payload.code });
  if (exists) throw new AppError(409, 'Coupon code already exists');
  const item = await Coupon.create(payload);
  return ok(res, { item }, 201);
});

r.patch('/:id', requireAuth, requireAdmin, validate(couponUpdateSchema), async (req, res) => {
  const id = asObjectId(p(req.params.id as any), 'coupon id');
  const existing = await Coupon.findById(id);
  if (!existing) throw new AppError(404, 'Coupon not found');
  const payload = normalizeCouponPayload({ ...existing.toObject(), ...req.body, code: req.body.code ?? existing.code }, true);
  if (payload.code && payload.code !== existing.code) {
    const dup = await Coupon.findOne({ code: payload.code, _id: { $ne: id } });
    if (dup) throw new AppError(409, 'Coupon code already exists');
  }
  // prevent invalidating usageCount
  delete (payload as any).usageCount;
  const item = await Coupon.findByIdAndUpdate(id, { $set: payload }, { returnDocument: 'after', runValidators: true });
  return ok(res, { item });
});

r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const id = asObjectId(p(req.params.id as any), 'coupon id');
  const item = await Coupon.findById(id);
  if (!item) throw new AppError(404, 'Coupon not found');
  // Soft-disable by default? preserve history; hard delete only if never used.
  if ((item.usageCount || 0) > 0) {
    item.active = false;
    await item.save();
    return ok(res, { deactivated: true, item });
  }
  await item.deleteOne();
  return ok(res, { deleted: true });
});

export default r;
