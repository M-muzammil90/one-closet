import { InventoryHistory } from '../models/InventoryHistory.js';

export async function recordInventoryHistory(entries: Array<{
  product: any; variantId?: string; sku?: string; productTitle?: string; variantLabel?: string;
  previousStock: number; newStock: number; quantityChanged: number;
  adjustmentType: 'stock_add'|'stock_reduce'|'manual_adjustment'|'order_deduction'|'cancellation_restoration'|'migration';
  reason?: string; adminUser?: any; order?: any; orderNumber?: string; meta?: any;
}>, session?: any) {
  if (!entries.length) return [];
  const docs = entries.map(e => ({ ...e, variantId: e.variantId || '', reason: e.reason || '', orderNumber: e.orderNumber || '', meta: e.meta || {} }));
  return InventoryHistory.insertMany(docs, session ? { session, ordered: true } : { ordered: true });
}

export async function listInventoryHistory(query: any) {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(String(query.limit || '50'), 10) || 50));
  const skip = (page - 1) * limit;
  const filter: any = {};
  if (query.productId) filter.product = query.productId;
  if (query.variantId) filter.variantId = String(query.variantId);
  if (query.adjustmentType) filter.adjustmentType = query.adjustmentType;
  if (query.orderId) filter.order = query.orderId;
  if (query.adminUserId) filter.adminUser = query.adminUserId;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(String(query.from));
    if (query.to) filter.createdAt.$lte = new Date(String(query.to));
  }
  const [items, total] = await Promise.all([
    InventoryHistory.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('adminUser', 'name email')
      .populate('product', 'title slug sku'),
    InventoryHistory.countDocuments(filter),
  ]);
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
}
