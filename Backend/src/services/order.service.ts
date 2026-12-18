import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/http.js';
import { asObjectId, pagination } from '../utils/db.js';
import { sendOrderStatusEmail } from './email.service.js';

const STATUS_LABELS: Record<string,string> = {
  order_placed:'Order Placed', confirmed:'Confirmed', processing:'Processing', packed:'Packed', shipped:'Shipped', out_for_delivery:'Out for Delivery', delivered:'Delivered', cancelled:'Cancelled'
};

export async function myOrders(userId: string, query: any) {
  const { page, limit, skip } = pagination(query);
  const [items, total] = await Promise.all([
    Order.find({ user: asObjectId(userId) }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments({ user: asObjectId(userId) }),
  ]);
  return { items, total, page, limit, pages: Math.ceil(total/limit) };
}
export async function myOrderById(userId: string, id: string) {
  const item = await Order.findOne({ _id: asObjectId(id), user: asObjectId(userId) });
  if (!item) throw new AppError(404, 'Order not found');
  return item;
}
export async function trackOrder(orderNumber: string, phone: string) {
  const cleanPhone = (phone || '').replace(/\D/g, '');
  const item = await Order.findOne({ orderNumber: (orderNumber||'').trim().toUpperCase() });
  if (!item) throw new AppError(404, 'Order not found. Please check your order number and phone number.');
  const itemPhone = (item.phone || '').replace(/\D/g, '');
  // match last 10 digits to be tolerant of formats
  const a = itemPhone.slice(-10); const b = cleanPhone.slice(-10);
  if (!a || !b || a !== b) throw new AppError(404, 'Order not found. Please check your order number and phone number.');
  return item;
}
export async function adminListOrders(query: any) {
  const { page, limit, skip } = pagination(query);
  const filter: any = {};
  if (query.status) filter.orderStatus = query.status;
  if (query.q) {
    const q = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ orderNumber: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }, { customerName: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];
  }
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  return { items, total, page, limit, pages: Math.ceil(total/limit) };
}
export async function adminGetOrder(id: string) {
  const item = await Order.findById(asObjectId(id));
  if (!item) throw new AppError(404, 'Order not found');
  return item;
}
export async function adminUpdateOrderStatus(
  id: string,
  status: string,
  opts?: { note?: string; courierName?: string; trackingNumber?: string } | string
) {
  const options = typeof opts === 'string' ? { note: opts } : (opts || {});
  const allowed = ['order_placed','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled'];
  if (!allowed.includes(status)) throw new AppError(400, 'Invalid status');
  const order = await Order.findById(asObjectId(id));
  if (!order) throw new AppError(404, 'Order not found');

  const prevStatus = order.orderStatus;
  if (prevStatus === 'cancelled' && status !== 'cancelled') {
    throw new AppError(400, 'Cancelled orders cannot be reopened.');
  }
  if (status === 'cancelled' && prevStatus === 'delivered') {
    throw new AppError(400, 'Delivered orders cannot be cancelled.');
  }

  // Restore stock once when transitioning into cancelled from a non-cancelled state
  if (status === 'cancelled' && prevStatus !== 'cancelled') {
    for (const item of order.items as any[]) {
      if (!item.product || !item.variantId) continue;
      await Product.updateOne(
        { _id: item.product, 'variants._id': item.variantId },
        { $inc: { 'variants.$.stock': item.quantity } }
      );
    }
  }

  order.orderStatus = status as any;
  if (options.courierName !== undefined) (order as any).courierName = String(options.courierName).trim();
  if (options.trackingNumber !== undefined) (order as any).trackingNumber = String(options.trackingNumber).trim();
  if (status === 'delivered') order.paymentStatus = 'paid';
  if (status === 'cancelled') order.paymentStatus = order.paymentStatus === 'paid' ? 'refunded' : 'failed';
  order.statusHistory.push({ status, note: options.note || '', at: new Date() } as any);
  await order.save();
  try { await sendOrderStatusEmail(order.email, order.customerName, order.orderNumber, STATUS_LABELS[status] || status); } catch (e) { console.error('[mail] status email failed', (e as Error).message); }
  return order;
}

export async function adminDashboard() {
  const [orderCount, pendingOrders, deliveredOrders, cancelledOrders, revenueAgg, productCount, lowStockItems, totalStockAgg, customerCount, recentOrders, salesByDay, ordersByStatus] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: { $in: ['order_placed','confirmed','processing','packed','shipped','out_for_delivery'] } }),
    Order.countDocuments({ orderStatus: 'delivered' }),
    Order.countDocuments({ orderStatus: 'cancelled' }),
    Order.aggregate([{ $match: { orderStatus: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Product.countDocuments({ status: 'active' }),
    Product.aggregate([
      { $match: { status: { $ne: 'archived' } } },
      { $unwind: '$variants' },
      { $match: { 'variants.stock': { $lte: 5 } } },
      { $sort: { 'variants.stock': 1 } },
      { $limit: 20 },
      { $project: { productId: '$_id', title: 1, color: '$variants.color', size: '$variants.size', sku: '$variants.sku', stock: '$variants.stock' } },
    ]),
    Product.aggregate([
      { $match: { status: { $ne: 'archived' } } },
      { $unwind: '$variants' },
      { $group: { _id: null, totalUnits: { $sum: '$variants.stock' } } },
    ]),
    User.countDocuments({ role: 'customer' }),
    Order.find().sort({ createdAt: -1 }).limit(8),
    Order.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 6*24*60*60*1000) }, orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
    ]),
  ]);
  const revenue = revenueAgg[0]?.total || 0;
  const totalUnits = totalStockAgg[0]?.totalUnits || 0;
  const lowStockCount = lowStockItems.length;
  return {
    stats: { orderCount, pendingOrders, deliveredOrders, cancelledOrders, revenue, productCount, totalUnits, lowStockCount, customerCount },
    lowStockItems,
    recentOrders,
    salesByDay,
    ordersByStatus,
  };
}

export async function adminCustomers(query: any) {
  const { page, limit, skip } = pagination(query);
  const filter: any = { role: 'customer' };
  if (query.status && ['pending', 'active', 'suspended'].includes(String(query.status))) {
    filter.accountStatus = String(query.status);
  }
  if (query.q) {
    const q = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(q,'i') }, { email: new RegExp(q,'i') }, { phone: new RegExp(q,'i') }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  // attach order stats
  const ids = items.map(u => u._id);
  const stats = await Order.aggregate([
    { $match: { user: { $in: ids } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, spend: { $sum: '$total' }, lastOrderAt: { $max: '$createdAt' } } },
  ]);
  const map = new Map(stats.map((s: any) => [String(s._id), s]));
  const enriched = items.map(u => ({ ...u.toObject(), stats: map.get(String(u._id)) || { orders: 0, spend: 0, lastOrderAt: null } }));
  return { items: enriched, total, page, limit, pages: Math.ceil(total/limit) };
}

export async function adminCustomerDetail(id: string) {
  const _id = asObjectId(id, 'customer id');
  const customer = await User.findOne({ _id, role: 'customer' }).select('-passwordHash');
  if (!customer) throw new AppError(404, 'Customer not found');
  const orders = await Order.find({ $or: [{ user: _id }, { email: customer.email }] }).sort({ createdAt: -1 });
  return { item: customer, orders };
}

export async function adminUpdateCustomer(id: string, body: { accountStatus?: string; notes?: string }) {
  const _id = asObjectId(id, 'customer id');
  const patch: any = {};
  if (body.accountStatus !== undefined) {
    if (!['pending', 'active', 'suspended'].includes(body.accountStatus)) {
      throw new AppError(400, 'Invalid account status');
    }
    patch.accountStatus = body.accountStatus;
  }
  if (body.notes !== undefined) {
    patch.notes = String(body.notes).slice(0, 2000);
  }
  const customer = await User.findOneAndUpdate({ _id, role: 'customer' }, { $set: patch }, { new: true }).select('-passwordHash');
  if (!customer) throw new AppError(404, 'Customer not found');
  return customer;
}

export async function adminInventory() {
  const products = await Product.find({ status: { $ne: 'archived' } }).select('title slug sku variants status price').sort({ title: 1 });
  return products;
}
