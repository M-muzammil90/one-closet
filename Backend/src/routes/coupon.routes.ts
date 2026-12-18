import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { Coupon } from '../models/Coupon.js';
import { ok, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { AppError } from '../utils/http.js';

const r = Router();

r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const items = await Coupon.find().sort({ createdAt: -1 });
  return ok(res, { items });
});
r.post('/validate', async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);
  const coupon = await Coupon.findOne({ code, active: true });
  if (!coupon) return ok(res, { valid: false, reason: 'Coupon not found.' });
  const now = new Date();
  if (coupon.startDate && coupon.startDate > now) return ok(res, { valid: false, reason: 'Coupon is not active yet.' });
  if (coupon.expiryDate && coupon.expiryDate < now) return ok(res, { valid: false, reason: 'Coupon has expired.' });
  if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) return ok(res, { valid: false, reason: 'Coupon usage limit reached.' });
  if (subtotal < (coupon.minimumOrder || 0)) return ok(res, { valid: false, reason: `Minimum order is ${coupon.minimumOrder}.` });
  let discountAmount = coupon.discountType === 'percentage' ? (subtotal * coupon.discountValue) / 100 : coupon.discountValue;
  if (coupon.maximumDiscount != null) discountAmount = Math.min(discountAmount, coupon.maximumDiscount);
  discountAmount = Math.min(discountAmount, subtotal);
  return ok(res, { valid: true, coupon, discountAmount: Math.round(discountAmount * 100) / 100 });
});
r.post('/', requireAuth, requireAdmin, async (req, res) => {
  const payload = { ...req.body, code: String(req.body.code || '').trim().toUpperCase() };
  const exists = await Coupon.findOne({ code: payload.code });
  if (exists) throw new AppError(409, 'Coupon code already exists');
  const item = await Coupon.create(payload);
  return ok(res, { item }, 201);
});
r.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  const payload = { ...req.body };
  if (payload.code) payload.code = String(payload.code).trim().toUpperCase();
  const item = await Coupon.findByIdAndUpdate(asObjectId(p(req.params.id as any)), payload, { new: true });
  return ok(res, { item });
});
r.delete('/:id', requireAuth, requireAdmin, async (req, res) => { await Coupon.findByIdAndDelete(asObjectId(p(req.params.id as any))); return ok(res, { deleted: true }); });
export default r;

