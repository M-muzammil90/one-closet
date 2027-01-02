import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { Cart } from '../models/Cart.js';
import { Wishlist } from '../models/Wishlist.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { EmailOtpChallenge } from '../models/EmailOtpChallenge.js';
import { CheckoutIntent } from '../models/CheckoutIntent.js';
import { Review } from '../models/Review.js';
import { Media } from '../models/Media.js';
import { EmailOutbox } from '../models/EmailOutbox.js';
import { AppError } from '../utils/http.js';
import { asObjectId, pagination } from '../utils/db.js';
import { enqueueOrderStatus, enqueuePaymentConfirmation, processEmailOutboxEvent } from './emailOutbox.service.js';

async function queueAndSendOrderStatus(order: any) {
  try {
    const eventKey = await enqueueOrderStatus(order);
    await processEmailOutboxEvent(eventKey);
  } catch {
    console.error('[mail] order status notification could not be queued or sent');
  }
}

async function queueAndSendPaymentConfirmation(order: any) {
  try {
    const eventKey = await enqueuePaymentConfirmation(order);
    await processEmailOutboxEvent(eventKey);
  } catch {
    console.error('[mail] payment confirmation could not be queued or sent');
  }
}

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
export async function adminConfirmPaymentReceived(id: string) {
  const order = await Order.findById(asObjectId(id));
  if (!order) throw new AppError(404, 'Order not found');
  if (order.orderStatus !== 'delivered') {
    throw new AppError(409, 'Confirm payment only after the COD order is delivered.', 'PAYMENT_NOT_READY');
  }
  if (order.paymentStatus === 'paid') return order;
  if (order.paymentMethod !== 'cod' || order.paymentStatus !== 'pending') {
    throw new AppError(409, 'This order is not awaiting COD payment confirmation.', 'PAYMENT_NOT_PENDING');
  }
  order.paymentStatus = 'paid';
  await order.save();
  await queueAndSendPaymentConfirmation(order);
  return order;
}
export async function adminUpdateOrderStatus(
  id: string,
  status: string,
  opts?: { note?: string; courierName?: string; trackingNumber?: string; adminUserId?: string } | string
) {
  const options = typeof opts === 'string' ? { note: opts } : (opts || {});
  const allowed = ['order_placed','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled'];
  if (!allowed.includes(status)) throw new AppError(400, 'Invalid status');
  const order = await Order.findById(asObjectId(id));
  if (!order) throw new AppError(404, 'Order not found');

  const prevStatus = order.orderStatus;
  if (prevStatus === status) return order;
  if (prevStatus === 'cancelled' && status !== 'cancelled') {
    throw new AppError(400, 'Cancelled orders cannot be reopened.');
  }
  if (status === 'cancelled' && prevStatus === 'delivered') {
    throw new AppError(400, 'Delivered orders cannot be cancelled.');
  }

  // Restore stock once when transitioning into cancelled from a non-cancelled state (atomic claim prevents double-restoration under concurrency)
  if (status === 'cancelled' && prevStatus !== 'cancelled') {
    const nextPaymentStatus = order.paymentStatus === 'paid' ? 'refunded' : order.paymentStatus;
    const noteText = `${options.note || ''} [stock-restored]`.trim();
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, orderStatus: { $nin: ['cancelled', 'delivered'] } },
      {
        $set: {
          orderStatus: 'cancelled',
          paymentStatus: nextPaymentStatus,
          ...(options.courierName !== undefined ? { courierName: String(options.courierName).trim() } : {}),
          ...(options.trackingNumber !== undefined ? { trackingNumber: String(options.trackingNumber).trim() } : {}),
        },
        $push: { statusHistory: { status: 'cancelled', note: noteText, at: new Date() } },
      },
      { returnDocument: 'after' }
    );
    if (!claimed) {
      const fresh = await Order.findById(order._id);
      if (fresh && fresh.orderStatus === 'cancelled') return fresh;
      throw new AppError(400, 'Delivered orders cannot be cancelled.');
    }
    for (const item of claimed.items as any[]) {
      if (!item.product) continue;
      if (item.variantId) {
        const product = await Product.findOne({ _id: item.product, 'variants._id': item.variantId });
        const variant: any = product?.variants?.find((v: any) => String(v._id) === String(item.variantId));
        const prevStock = Number(variant?.stock ?? 0);
        const r = await Product.updateOne(
          { _id: item.product, 'variants._id': item.variantId },
          { $inc: { 'variants.$.stock': item.quantity } }
        );
        if (r.modifiedCount > 0) {
          await InventoryHistory.create({
            product: item.product, variantId: String(item.variantId), sku: item.sku || variant?.sku || '',
            productTitle: item.title || product?.title || '', variantLabel: [item.color, item.size].filter(Boolean).join(' / '),
            previousStock: prevStock, newStock: prevStock + Number(item.quantity || 0), quantityChanged: Number(item.quantity || 0),
            adjustmentType: 'cancellation_restoration', reason: `Order ${claimed.orderNumber} cancelled`,
            adminUser: options.adminUserId || null, order: claimed._id, orderNumber: claimed.orderNumber,
          });
        } else {
          const p2 = await Product.findById(item.product);
          if (p2 && (p2 as any).inventoryStock != null) {
            const prev = Number((p2 as any).inventoryStock || 0);
            const ur = await Product.updateOne({ _id: item.product, inventoryStock: { $ne: null } }, { $inc: { inventoryStock: item.quantity } });
            if (ur.modifiedCount > 0) {
              await InventoryHistory.create({ product: item.product, variantId: '', sku: item.sku || p2.sku || '', productTitle: item.title || p2.title || '', variantLabel: '', previousStock: prev, newStock: prev + Number(item.quantity || 0), quantityChanged: Number(item.quantity || 0), adjustmentType: 'cancellation_restoration', reason: `Order ${claimed.orderNumber} cancelled`, adminUser: options.adminUserId || null, order: claimed._id, orderNumber: claimed.orderNumber });
            }
          }
        }
      } else {
        const p2 = await Product.findById(item.product);
        if (p2 && (p2 as any).inventoryStock != null) {
          const prev = Number((p2 as any).inventoryStock || 0);
          const ur = await Product.updateOne({ _id: item.product, inventoryStock: { $ne: null } }, { $inc: { inventoryStock: item.quantity } });
          if (ur.modifiedCount > 0) {
            await InventoryHistory.create({ product: item.product, variantId: '', sku: item.sku || p2.sku || '', productTitle: item.title || p2.title || '', variantLabel: '', previousStock: prev, newStock: prev + Number(item.quantity || 0), quantityChanged: Number(item.quantity || 0), adjustmentType: 'cancellation_restoration', reason: `Order ${claimed.orderNumber} cancelled`, adminUser: options.adminUserId || null, order: claimed._id, orderNumber: claimed.orderNumber });
          }
        }
      }
    }
    await queueAndSendOrderStatus(claimed);
    return claimed;
  }

  order.orderStatus = status as any;
  if (options.courierName !== undefined) (order as any).courierName = String(options.courierName).trim();
  if (options.trackingNumber !== undefined) (order as any).trackingNumber = String(options.trackingNumber).trim();
  order.statusHistory.push({ status, note: options.note || '', at: new Date() } as any);
  await order.save();
  await queueAndSendOrderStatus(order);
  return order;
}

async function countCustomersIncludingGuestOrders() {
  const [registeredCount, guestCounts] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Order.aggregate([
      { $match: { user: null, customerAccountDeletedAt: null, email: { $type: 'string', $ne: '' } } },
      { $group: { _id: { $toLower: '$email' } } },
      { $lookup: { from: User.collection.name, localField: '_id', foreignField: 'normalizedEmail', as: 'registeredAccount' } },
      { $match: { registeredAccount: { $size: 0 } } },
      { $count: 'total' },
    ]),
  ]);
  return registeredCount + Number(guestCounts[0]?.total || 0);
}

export async function adminDashboard() {
  const [orderCount, pendingOrders, deliveredOrders, cancelledOrders, revenueAgg, productCount, lowStockItems, totalStockAgg, customerCount, recentOrders, salesByDay, ordersByStatus] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: { $in: ['order_placed','confirmed','processing','packed','shipped','out_for_delivery'] } }),
    Order.countDocuments({ orderStatus: 'delivered' }),
    Order.countDocuments({ orderStatus: 'cancelled' }),
    Order.aggregate([{ $match: { paymentStatus: 'paid', orderStatus: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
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
    countCustomersIncludingGuestOrders(),
    Order.find().sort({ createdAt: -1 }).limit(8),
    Order.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 6*24*60*60*1000) }, paymentStatus: 'paid', orderStatus: { $ne: 'cancelled' } } },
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
  return { stats: { orderCount, pendingOrders, deliveredOrders, cancelledOrders, revenue, productCount, totalUnits, lowStockCount, customerCount }, lowStockItems, recentOrders, salesByDay, ordersByStatus };
}

export async function adminCustomers(query: any) {
  const { page, limit } = pagination(query);
  const skip = (page - 1) * limit;
  const filter: any = {};
  if (query.status && ['pending', 'active', 'suspended'].includes(String(query.status))) {
    filter.accountStatus = String(query.status);
  }
  if (query.q) {
    const q = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  const accountEmails = users.map((user) => String(user.normalizedEmail || user.email).toLowerCase());
  const accountStats = accountEmails.length ? await Order.aggregate([
    { $match: { email: { $in: accountEmails } } },
    { $group: { _id: { $toLower: '$email' }, orders: { $sum: 1 }, spend: { $sum: '$total' }, lastOrderAt: { $max: '$createdAt' } } },
  ]) : [];
  const statsByEmail = new Map(accountStats.map((stats: any) => [String(stats._id), stats]));
  const items = users.map((user) => {
    const item: any = user.toObject();
    delete item.passwordHash;
    item.stats = statsByEmail.get(String(user.normalizedEmail || user.email).toLowerCase()) || { orders: 0, spend: 0, lastOrderAt: null };
    return item;
  });
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
}

export async function adminCustomerDetail(id: string) {
  const _id = asObjectId(id, 'user id');
  const user = await User.findById(_id).select('-passwordHash');
  if (!user) throw new AppError(404, 'User not found');
  const orders = await Order.find({ $or: [{ user: _id }, { email: user.email }] }).sort({ createdAt: -1 });
  return { item: user, orders };
}

export async function adminUpdateCustomer(id: string, body: { accountStatus?: string; notes?: string; role?: 'customer' | 'admin' }, adminId?: string) {
  const _id = asObjectId(id, 'user id');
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
  if (body.role !== undefined) {
    if (body.role !== 'admin' && body.role !== 'customer') throw new AppError(400, 'Invalid account role');
    if (adminId && String(_id) === adminId && body.role !== 'admin') {
      throw new AppError(400, 'You cannot remove your own admin role.');
    }
    patch.role = body.role;
  }
  if (!Object.keys(patch).length) throw new AppError(400, 'At least one user field is required');
  const user = await User.findOneAndUpdate({ _id }, { $set: patch }, { returnDocument: 'after', runValidators: true }).select('-passwordHash');
  if (!user) throw new AppError(404, 'User not found');
  if (patch.accountStatus && patch.accountStatus !== 'active') {
    await RefreshSession.updateMany({ user: _id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  if (patch.role !== undefined) {
    await RefreshSession.updateMany({ user: _id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  return user;
}

export async function adminDeleteCustomer(id: string, adminId: string) {
  const _id = asObjectId(id, 'user id');
  if (String(_id) === adminId) throw new AppError(400, 'You cannot delete your own admin account.');
  const session = await mongoose.startSession();
  try {
    let deleted = false;
    await session.withTransaction(async () => {
      const user = await User.findOneAndDelete({ _id }, { session });
      if (!user) throw new AppError(404, 'User not found');
      deleted = true;
      await Cart.deleteMany({ user: _id }, { session });
      await Wishlist.deleteMany({ user: _id }, { session });
      await RefreshSession.deleteMany({ user: _id }, { session });
      await EmailOtpChallenge.deleteMany({ email: user.email }, { session });
      await CheckoutIntent.deleteMany({ user: _id }, { session });
      await Review.deleteMany({ user: _id }, { session });
      await Order.updateMany({ user: _id }, { $set: { user: null, customerAccountDeletedAt: new Date() } }, { session });
      await InventoryHistory.updateMany({ adminUser: _id }, { $set: { adminUser: null } }, { session });
      await Media.updateMany({ createdBy: _id }, { $set: { createdBy: null } }, { session });
    });
    return { deleted };
  } finally {
    await session.endSession();
  }
}

export async function adminDeleteOrder(id: string) {
  const _id = asObjectId(id, 'order id');
  const session = await mongoose.startSession();
  try {
    let deleted = false;
    await session.withTransaction(async () => {
      const order = await Order.findOneAndDelete({ _id }, { session });
      if (!order) throw new AppError(404, 'Order not found');
      deleted = true;
      const checkoutIntents = await CheckoutIntent.find({ order: _id }).select('_id').session(session);
      const checkoutIntentIds = checkoutIntents.map((intent) => intent._id);
      // Keep inventory audit snapshots and orderNumber; remove only the dangling reference.
      await InventoryHistory.updateMany({ order: _id }, { $set: { order: null } }, { session });
      // Prevent queued notifications from being delivered for an order removed by an admin.
      await EmailOutbox.deleteMany({ order: _id }, { session });
      await EmailOtpChallenge.deleteMany({ associatedCheckoutIntent: { $in: checkoutIntentIds } }, { session });
      await CheckoutIntent.deleteMany({ order: _id }, { session });
    });
    return { deleted };
  } finally {
    await session.endSession();
  }
}

export async function adminInventory() {
  const products = await Product.find({ status: { $ne: 'archived' } })
    .select('title slug sku category images variants status price salePrice discountType discountValue discountActive inventoryStock lowStockThreshold')
    .populate('category', 'name slug department')
    .sort({ title: 1 });
  return products;
}
