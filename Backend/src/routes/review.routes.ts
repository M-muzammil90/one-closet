import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ok, AppError, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';

const r = Router();

r.get('/', async (req, res) => {
  const filter: any = {};
  if (req.query.productId) filter.product = asObjectId(String(req.query.productId), 'productId');
  filter.moderationStatus = 'approved';
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '100'), 10) || 100));
  const items = await Review.find(filter)
    .populate('user', 'name')
    .populate('product', 'title slug images')
    .sort({ createdAt: -1 })
    .limit(limit);
  return ok(res, { items });
});

r.get('/admin/all', requireAuth, requireAdmin, async (_req, res) => {
  const items = await Review.find()
    .populate('user', 'name email')
    .populate('product', 'title slug images')
    .sort({ createdAt: -1 });
  return ok(res, { items });
});

r.post('/', requireAuth, async (req: any, res) => {
  const { productId, rating, title, comment } = req.body || {};
  const product = asObjectId(String(productId || ''), 'productId');
  const productDoc = await Product.findById(product).select('_id status');
  if (!productDoc) throw new AppError(404, 'Product not found.');

  const cleanComment = String(comment || '').trim();
  if (cleanComment.length < 5) {
    throw new AppError(400, 'Please write a review comment of at least 5 characters.', 'VALIDATION_ERROR');
  }

  const existing = await Review.findOne({ user: req.user.id, product });
  if (existing) throw new AppError(409, 'You have already submitted a review for this product.');

  const deliveredOrder = await Order.findOne({
    user: req.user.id,
    orderStatus: 'delivered',
    'items.product': product,
  }).select('_id');

  const numRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const item = await Review.create({
    user: req.user.id,
    product,
    rating: numRating,
    title: String(title || '').trim().slice(0, 140),
    comment: cleanComment.slice(0, 1000),
    verifiedPurchase: Boolean(deliveredOrder),
    moderationStatus: 'pending',
  });
  await item.populate([
    { path: 'user', select: 'name' },
    { path: 'product', select: 'title slug images' },
  ]);
  return ok(res, { item }, 201);
});

r.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const { status } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(status)) throw new AppError(400, 'Invalid status');
  const item = await Review.findByIdAndUpdate(
    asObjectId(p(req.params.id as any)),
    { moderationStatus: status },
    { new: true }
  )
    .populate('user', 'name email')
    .populate('product', 'title slug images');
  if (!item) throw new AppError(404, 'Review not found');
  return ok(res, { item });
});

r.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  await Review.findByIdAndDelete(asObjectId(p(req.params.id as any)));
  return ok(res, { deleted: true });
});

export default r;
