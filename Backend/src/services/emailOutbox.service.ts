import mongoose from 'mongoose';
import crypto from 'crypto';
import { EmailOutbox } from '../models/EmailOutbox.js';
import { Order } from '../models/Order.js';
import { env } from '../config/env.js';
import { sendAdminNewOrderEmail, sendOrderConfirmationEmail, sendOrderStatusEmail, sendPaymentConfirmationEmail, type OrderEmailData } from './email.service.js';

const MAX_ATTEMPTS = 6;
// Longer than the Vercel function ceiling and SMTP transport timeouts so a
// second worker cannot reclaim an event while the first send is still active.
const LOCK_MS = 60_000;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];

function asOrderEmailData(order: any): OrderEmailData {
  return {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    email: order.email,
    phone: order.phone,
    shippingAddress: order.shippingAddress,
    items: order.items,
    subtotal: order.subtotal,
    discount: order.discount,
    shippingFee: order.shippingFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    createdAt: order.createdAt,
  };
}

async function createOutboxItem(data: {
  eventKey: string;
  orderId: mongoose.Types.ObjectId;
  kind: 'customer_confirmation' | 'admin_new_order' | 'order_status' | 'payment_confirmation';
  recipient: string;
  status?: string;
  courierName?: string;
  trackingNumber?: string;
  session?: mongoose.ClientSession;
}) {
  try {
    await EmailOutbox.create([{
      eventKey: data.eventKey,
      order: data.orderId,
      kind: data.kind,
      recipient: data.recipient,
      statusSnapshot: data.status || '',
      courierNameSnapshot: data.courierName || '',
      trackingNumberSnapshot: data.trackingNumber || '',
    }], data.session ? { session: data.session } : {});
  } catch (error: any) {
    if (error?.code !== 11000) throw error;
  }
}

export async function enqueueOrderCreated(order: any, session?: mongoose.ClientSession) {
  const eventKeys = [`order:${order._id}:customer_confirmation`];
  await createOutboxItem({
    eventKey: eventKeys[0], orderId: order._id,
    kind: 'customer_confirmation', recipient: order.email, session,
  });
  if (env.ORDER_NOTIFICATION_EMAIL) {
    eventKeys.push(`order:${order._id}:admin_new_order`);
    await createOutboxItem({
      eventKey: eventKeys[1], orderId: order._id,
      kind: 'admin_new_order', recipient: env.ORDER_NOTIFICATION_EMAIL, session,
    });
  }
  return eventKeys;
}

export async function enqueueOrderStatus(order: any, session?: mongoose.ClientSession) {
  const ordinal = Number(order.statusHistory?.length || 0);
  const eventKey = `order:${order._id}:status:${ordinal}`;
  await createOutboxItem({
    eventKey,
    orderId: order._id,
    kind: 'order_status',
    recipient: order.email,
    status: String(order.orderStatus || ''),
    courierName: String(order.courierName || ''),
    trackingNumber: String(order.trackingNumber || ''),
    session,
  });
  return eventKey;
}

export async function enqueuePaymentConfirmation(order: any, session?: mongoose.ClientSession) {
  const eventKey = `order:${order._id}:payment-confirmed`;
  await createOutboxItem({
    eventKey,
    orderId: order._id,
    kind: 'payment_confirmation',
    recipient: order.email,
    session,
  });
  return eventKey;
}

function isPermanentDeliveryFailure(error: any) {
  const code = String(error?.code || '');
  const smtpResponseCode = Number(error?.responseCode || 0);
  return code === 'EMAIL_NOT_CONFIGURED' || code === 'EMAIL_DELIVERY_PERMANENT' || code === 'EMAIL_INVALID_RECIPIENT' || code === 'EMAIL_INVALID_MESSAGE' || code === 'EAUTH' || code === 'EENVELOPE' || (smtpResponseCode >= 500 && smtpResponseCode < 600);
}

export async function processEmailOutboxBatch(limit = 5) {
  const safeLimit = Math.max(1, Math.min(10, Math.floor(limit)));
  const result = { acceptedByProvider: 0, retried: 0, permanentlyFailed: 0 };
  const now = new Date();
  await EmailOutbox.updateMany(
    { status: 'processing', lockedUntil: { $lte: now }, attempts: { $gte: MAX_ATTEMPTS } },
    { $set: { status: 'failed', lockedUntil: null, lastErrorCode: 'EMAIL_RETRY_LIMIT' } }
  );
  for (let index = 0; index < safeLimit; index += 1) {
    const now = new Date();
    const item: any = await EmailOutbox.findOneAndUpdate(
      {
        attempts: { $lt: MAX_ATTEMPTS },
        $or: [
          { status: 'pending', availableAt: { $lte: now } },
          { status: 'processing', lockedUntil: { $lte: now } },
        ],
      },
      { $set: { status: 'processing', lockedUntil: new Date(now.getTime() + LOCK_MS) }, $inc: { attempts: 1 } },
      { returnDocument: 'after', sort: { availableAt: 1, createdAt: 1 } }
    );
    if (!item) break;
    const outcome = await deliverClaimedItem(item);
    if (outcome === 'sent') result.acceptedByProvider += 1;
    else if (outcome === 'failed') result.permanentlyFailed += 1;
    else result.retried += 1;
  }
  return result;
}

type DeliveryOutcome = 'sent' | 'retried' | 'failed';

async function deliverClaimedItem(item: any): Promise<DeliveryOutcome> {
  try {
    const order: any = await Order.findById(item.order);
    if (!order) throw Object.assign(new Error('Related order no longer exists.'), { code: 'ORDER_MISSING' });
    const data = asOrderEmailData(order);
    if (item.kind === 'customer_confirmation') await sendOrderConfirmationEmail(data, item.eventKey);
    else if (item.kind === 'admin_new_order') await sendAdminNewOrderEmail(item.recipient, data, item.eventKey);
    else if (item.kind === 'payment_confirmation') await sendPaymentConfirmationEmail(data, item.eventKey);
    else await sendOrderStatusEmail({
      ...data,
      orderStatus: item.statusSnapshot || data.orderStatus,
      courierName: item.courierNameSnapshot,
      trackingNumber: item.trackingNumberSnapshot,
    }, item.eventKey);
    await EmailOutbox.updateOne({ _id: item._id, status: 'processing' }, { $set: { status: 'sent', sentAt: new Date(), lockedUntil: null, lastErrorCode: '' } });
    return 'sent';
  } catch (error: any) {
    const permanent = isPermanentDeliveryFailure(error) || item.attempts >= MAX_ATTEMPTS;
    const delay = RETRY_DELAYS_MS[Math.min(item.attempts - 1, RETRY_DELAYS_MS.length - 1)];
    const code = String(error?.code || 'EMAIL_DELIVERY_FAILED').slice(0, 80);
    await EmailOutbox.updateOne({ _id: item._id, status: 'processing' }, {
      $set: {
        status: permanent ? 'failed' : 'pending',
        availableAt: new Date(Date.now() + delay),
        lockedUntil: null,
        lastErrorCode: code,
      },
    });
    return permanent ? 'failed' : 'retried';
  }
}

export async function processEmailOutboxEvent(eventKey: string) {
  const now = new Date();
  const item: any = await EmailOutbox.findOneAndUpdate(
    { eventKey, status: 'pending', availableAt: { $lte: now }, attempts: { $lt: MAX_ATTEMPTS } },
    { $set: { status: 'processing', lockedUntil: new Date(now.getTime() + LOCK_MS) }, $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  );
  if (!item) return false;
  return (await deliverClaimedItem(item)) === 'sent';
}

export function isAuthorizedOutboxRequest(authorization: string | undefined) {
  const secret = env.CRON_SECRET;
  if (!secret || !authorization) return false;
  const expected = crypto.createHash('sha256').update(`Bearer ${secret}`).digest();
  const supplied = crypto.createHash('sha256').update(authorization).digest();
  return crypto.timingSafeEqual(expected, supplied);
}
