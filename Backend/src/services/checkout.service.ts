import crypto from 'crypto';
import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { Coupon } from '../models/Coupon.js';
import { CheckoutIntent } from '../models/CheckoutIntent.js';
import { EmailOtpChallenge } from '../models/EmailOtpChallenge.js';
import { Order } from '../models/Order.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { AppError } from '../utils/http.js';
import { generateOtp, generateToken, hashSha256, hashesEqual, normalizeEmail } from '../utils/crypto.js';
import { asObjectId } from '../utils/db.js';
import { resolveVariant } from '../utils/variants.js';
import { sendCheckoutOtpEmail, sendOrderConfirmationEmail } from './email.service.js';
import { env } from '../config/env.js';

const CHECKOUT_TTL_MS = 30 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_MS = 60 * 1000;

function money(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }

async function getShippingConfig() {
  const cms = await CmsSettings.findOne({ key: 'main' });
  const shippingFee = Number((cms as any)?.shippingFee ?? 250);
  const freeShippingThreshold = Number((cms as any)?.freeShippingThreshold ?? 5000);
  const codEnabled = (cms as any)?.codEnabled !== false;
  return {
    shippingFee: Number.isFinite(shippingFee) && shippingFee >= 0 ? shippingFee : 250,
    freeShippingThreshold: Number.isFinite(freeShippingThreshold) && freeShippingThreshold >= 0 ? freeShippingThreshold : 5000,
    codEnabled,
  };
}

async function loadActiveCart(opts: { userId?: string; cartToken?: string }) {
  let cart: any = null;
  if (opts.userId) cart = await Cart.findOne({ user: asObjectId(opts.userId) });
  else if (opts.cartToken) cart = await Cart.findOne({ anonymousCartTokenHash: hashSha256(opts.cartToken) });
  if (!cart) return null;
  await cart.populate('items.product');
  return cart;
}

async function priceCart(cart: any, couponCode?: string) {
  const items: any[] = [];
  let subtotal = 0;
  for (const it of cart.items) {
    const p: any = it.product;
    if (!p || p.status !== 'active') throw new AppError(400, `Product is unavailable in your cart. Please review your cart.`);
    // A stale/invalid variantId (admin edits, older carts) must never block a legitimate order:
    // resolve by id, then sku, then normalized color/size, then closest in-stock variant.
    let variant = resolveVariant(p.variants as any[], {
      variantId: it.variantId,
      color: it.color,
      size: it.size,
    });
    if ((p.variants || []).length > 0 && !variant) {
      variant = resolveVariant(p.variants as any[], { variantId: it.variantId }, {
        allowFallback: true,
        quantity: it.quantity,
      });
      if (variant) console.warn(`[checkout] Re-matched stale variant for "${p.title}" to ${String(variant.sku || variant.color || '')} ${String(variant.size || '')}`.trim());
    }
    if ((p.variants || []).length > 0 && !variant) throw new AppError(400, `Selected variant is unavailable for ${p.title}.`);
    if (variant && Number(variant.stock ?? 0) < it.quantity) throw new AppError(400, `Insufficient stock for ${p.title} (${it.color}/${it.size}).`);
    const unitPrice = money(Number(p.salePrice ?? p.price ?? 0));
    const lineTotal = money(unitPrice * it.quantity);
    subtotal = money(subtotal + lineTotal);
    items.push({
      product: p._id,
      variantId: String(variant?._id || it.variantId || ''),
      color: it.color || variant?.color || '',
      size: it.size || variant?.size || '',
      quantity: it.quantity,
      title: p.title,
      slug: p.slug,
      image: p.images?.[0]?.url || '',
      sku: variant?.sku || p.sku || '',
      unitPrice,
      lineTotal,
    });
  }
  if (items.length === 0) throw new AppError(400, 'Your cart is empty.');
  let discount = 0;
  let appliedCoupon: any = null;
  if (couponCode) {
    const code = couponCode.trim().toUpperCase();
    const coupon = await Coupon.findOne({ code, active: true });
    if (!coupon) throw new AppError(400, 'Coupon code is invalid.');
    const now = new Date();
    if (coupon.startDate && coupon.startDate > now) throw new AppError(400, 'Coupon is not active yet.');
    if (coupon.expiryDate && coupon.expiryDate < now) throw new AppError(400, 'Coupon has expired.');
    if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) throw new AppError(400, 'Coupon usage limit reached.');
    if (subtotal < (coupon.minimumOrder || 0)) throw new AppError(400, `Minimum order for this coupon is ${coupon.minimumOrder}.`);
    if (coupon.discountType === 'percentage') discount = money((subtotal * coupon.discountValue) / 100);
    else discount = money(coupon.discountValue);
    if (coupon.maximumDiscount != null) discount = Math.min(discount, money(coupon.maximumDiscount));
    discount = Math.min(discount, subtotal);
    appliedCoupon = { code: coupon.code, discountAmount: discount, _id: coupon._id };
  }
  const shipCfg = await getShippingConfig();
  if (!shipCfg.codEnabled) throw new AppError(400, 'Cash on Delivery is currently disabled.');
  const shippingFee = shipCfg.freeShippingThreshold > 0 && (subtotal - discount) >= shipCfg.freeShippingThreshold ? 0 : shipCfg.shippingFee;
  const total = money(subtotal - discount + shippingFee);
  return { items, subtotal, discount, shippingFee, total, coupon: appliedCoupon ? { code: appliedCoupon.code, discountAmount: discount } : { code: '', discountAmount: 0 }, couponDocId: appliedCoupon?._id || null };
}

function makeOrderNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const rand = String(crypto.randomInt(100000, 1000000));
  return `MZV-${y}-${rand}`;
}

export async function createCheckoutIntent(input: {
  userId?: string; cartToken?: string; email: string; customerName: string; phone: string;
  address: { line1: string; line2?: string; city: string; state?: string; postalCode?: string; country?: string };
  notes?: string; couponCode?: string;
  items?: Array<{ productId: string; variantId?: string; color?: string; size?: string; quantity: number }>;
}) {
  if (!input.email || !input.customerName || !input.phone || !input.address?.line1 || !input.address?.city) {
    throw new AppError(400, 'Please fill in all required contact and delivery fields.');
  }
  let cart = await loadActiveCart({ userId: input.userId, cartToken: input.cartToken });
  if ((!cart || !cart.items?.length) && Array.isArray(input.items) && input.items.length > 0) {
    // Build a transient cart-like object from client-submitted item IDs (prices are NEVER trusted; fetched from DB below)
    cart = { items: input.items.map((it) => ({ product: it.productId, variantId: it.variantId || '', color: it.color || '', size: it.size || '', quantity: Math.max(1, Math.floor(Number(it.quantity || 1))) })) } as any;
    // populate product docs
    for (const it of cart.items as any[]) {
      it.product = await Product.findById(it.product);
    }
  }
  if (!cart || !cart.items?.length) throw new AppError(400, 'Cart not found.');
  const pricing = await priceCart(cart, input.couponCode);
  const token = generateToken(24);
  const intent = await CheckoutIntent.create({
    checkoutTokenHash: hashSha256(token),
    email: normalizeEmail(input.email),
    user: input.userId || null,
    shippingAddress: { name: input.customerName, phone: input.phone, line1: input.address.line1, line2: input.address.line2 || '', city: input.address.city, state: input.address.state || '', postalCode: input.address.postalCode || '', country: input.address.country || 'Pakistan' },
    validatedCartSnapshot: pricing.items,
    coupon: pricing.coupon,
    pricingSnapshot: { subtotal: pricing.subtotal, discount: pricing.discount, shippingFee: pricing.shippingFee, total: pricing.total },
    notes: input.notes || '',
    status: 'pending_otp',
    expiresAt: new Date(Date.now() + CHECKOUT_TTL_MS),
  });
  return { intentId: String(intent._id), checkoutToken: token, pricing: { subtotal: pricing.subtotal, discount: pricing.discount, shippingFee: pricing.shippingFee, total: pricing.total }, items: pricing.items.map(i => ({ title: i.title, quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal, image: i.image, color: i.color, size: i.size })) , email: intent.email };
}

export async function sendCheckoutOtp(input: { intentId: string; checkoutToken: string; email: string }) {
  const intent = await CheckoutIntent.findById(input.intentId);
  if (!intent) throw new AppError(404, 'Checkout session not found.');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(input.checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  if (['completed','expired','cancelled'].includes(intent.status)) throw new AppError(400, 'This checkout session is no longer active.');
  if (intent.expiresAt.getTime() < Date.now()) { intent.status = 'expired'; await intent.save(); throw new AppError(400, 'Checkout session expired. Please place order again.'); }
  const email = normalizeEmail(input.email);
  if (email !== intent.email) throw new AppError(400, 'Email does not match this checkout session.');

  const last = await EmailOtpChallenge.findOne({ email, purpose: 'checkout', associatedCheckoutIntent: intent._id, consumedAt: null }).sort({ createdAt: -1 });
  if (last && last.resendAvailableAt.getTime() > Date.now()) {
    const wait = Math.ceil((last.resendAvailableAt.getTime() - Date.now()) / 1000);
    throw new AppError(429, `Please wait ${wait}s before requesting another code.`, 'OTP_RESEND_COOLDOWN');
  }
  await EmailOtpChallenge.updateMany({ email, purpose: 'checkout', associatedCheckoutIntent: intent._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
  const otp = generateOtp();
  await EmailOtpChallenge.create({
    email, purpose: 'checkout', hashedOtp: hashSha256(otp),
    expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0, maxAttempts: 5,
    resendAvailableAt: new Date(Date.now() + RESEND_MS), associatedCheckoutIntent: intent._id,
  });
  await sendCheckoutOtpEmail(email, otp);
  intent.status = 'otp_sent';
  await intent.save();
  return { message: 'Verification code sent to your email.', expiresInSeconds: 300 };
}

export async function verifyCheckoutOtpAndPlaceOrder(input: { intentId: string; checkoutToken: string; email: string; otp: string; cartToken?: string }) {
  const email = normalizeEmail(input.email);
  const challenge = await EmailOtpChallenge.findOne({ email, purpose: 'checkout', associatedCheckoutIntent: asObjectId(input.intentId, 'intentId'), consumedAt: null }).sort({ createdAt: -1 });
  if (!challenge) throw new AppError(400, 'Verification code not found. Please request a new code.', 'OTP_NOT_FOUND');
  if (challenge.expiresAt.getTime() < Date.now()) throw new AppError(400, 'Verification code expired. Please request a new code.', 'OTP_EXPIRED');
  if (challenge.attempts >= challenge.maxAttempts) throw new AppError(429, 'Too many invalid attempts. Please request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  if (!hashesEqual(challenge.hashedOtp, hashSha256(input.otp.trim()))) {
    challenge.attempts += 1; await challenge.save();
    throw new AppError(400, 'Invalid verification code.', 'OTP_INVALID');
  }

  // verify intent
  const intent = await CheckoutIntent.findById(input.intentId);
  if (!intent) throw new AppError(404, 'Checkout session not found.');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(input.checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  if (intent.status === 'completed' && intent.order) {
    const existing = await Order.findById(intent.order);
    if (existing) return { order: existing, alreadyPlaced: true };
  }
  if (!['otp_sent','pending_otp','verified'].includes(intent.status)) throw new AppError(400, 'Checkout session is no longer active.');
  if (intent.expiresAt.getTime() < Date.now()) { intent.status = 'expired'; await intent.save(); throw new AppError(400, 'Checkout session expired.'); }
  if (intent.email !== email) throw new AppError(400, 'Email mismatch.');

  // transactional order placement
  const session = await mongoose.startSession();
  let order: any = null;
  try {
    await session.withTransaction(async () => {
      // revalidate stock/prices
      let subtotal = 0;
      const orderItems: any[] = [];
      for (const snap of intent.validatedCartSnapshot as any[]) {
        const product = await Product.findById(snap.product).session(session);
        if (!product || product.status !== 'active') throw new AppError(400, `${snap.title} is no longer available.`);
        let variant = resolveVariant(product.variants as any[], {
          variantId: snap.variantId,
          sku: snap.sku,
          color: snap.color,
          size: snap.size,
        });
        if ((product.variants || []).length > 0 && !variant) {
          variant = resolveVariant(product.variants as any[], { variantId: snap.variantId, sku: snap.sku }, {
            allowFallback: true,
            quantity: snap.quantity,
          });
          if (variant) console.warn(`[checkout] Re-matched stale variant at order placement for "${product.title}"`);
        }
        if ((product.variants || []).length > 0 && !variant) throw new AppError(400, `Variant unavailable for ${product.title}.`);
        if (variant && Number(variant.stock ?? 0) < snap.quantity) throw new AppError(400, `Insufficient stock for ${product.title} (${snap.color}/${snap.size}).`);
        const unitPrice = money(Number(product.salePrice ?? product.price ?? 0));
        const lineTotal = money(unitPrice * snap.quantity);
        subtotal = money(subtotal + lineTotal);
        orderItems.push({
          product: product._id, title: product.title, slug: product.slug,
          image: product.images?.[0]?.url || snap.image || '', sku: variant?.sku || product.sku || '',
          variantId: String(variant?._id || snap.variantId || ''), color: snap.color || variant?.color || '', size: snap.size || variant?.size || '',
          quantity: snap.quantity, unitPrice, lineTotal,
        });
        // decrement stock atomically
        if (variant) {
          const upd = await Product.updateOne(
            {
              _id: product._id,
              variants: { $elemMatch: { _id: variant._id, stock: { $gte: snap.quantity } } },
            },
            { $inc: { 'variants.$.stock': -snap.quantity } },
            { session }
          );
          if (upd.modifiedCount !== 1) throw new AppError(409, `Stock changed for ${product.title}. Please try again.`);
        }
      }
      // revalidate coupon
      let discount = 0;
      let couponInfo: any = { code: '', discountAmount: 0 };
      if (intent.coupon?.code) {
        const coupon = await Coupon.findOne({ code: intent.coupon.code, active: true }).session(session);
        if (!coupon) throw new AppError(400, 'Coupon is no longer valid.');
        const now = new Date();
        if ((coupon.startDate && coupon.startDate > now) || (coupon.expiryDate && coupon.expiryDate < now)) throw new AppError(400, 'Coupon is no longer valid.');
        if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) throw new AppError(400, 'Coupon usage limit reached.');
        if (subtotal < (coupon.minimumOrder || 0)) throw new AppError(400, 'Coupon minimum order not met.');
        discount = coupon.discountType === 'percentage' ? money((subtotal * coupon.discountValue) / 100) : money(coupon.discountValue);
        if (coupon.maximumDiscount != null) discount = Math.min(discount, money(coupon.maximumDiscount));
        discount = Math.min(discount, subtotal);
        couponInfo = { code: coupon.code, discountAmount: discount };
        coupon.usageCount += 1;
        await coupon.save({ session });
      }
      const shipCfg = await getShippingConfig();
      const shippingFee = shipCfg.freeShippingThreshold > 0 && (subtotal - discount) >= shipCfg.freeShippingThreshold ? 0 : shipCfg.shippingFee;
      const total = money(subtotal - discount + shippingFee);

      const orderNumber = makeOrderNumber();
      const created = await Order.create([{
        orderNumber,
        user: intent.user || null,
        customerName: intent.shippingAddress?.name || '',
        email: intent.email,
        phone: intent.shippingAddress?.phone || '',
        emailVerifiedForOrder: true,
        shippingAddress: {
          line1: intent.shippingAddress?.line1 || '',
          line2: intent.shippingAddress?.line2 || '',
          city: intent.shippingAddress?.city || '',
          state: intent.shippingAddress?.state || '',
          postalCode: intent.shippingAddress?.postalCode || '',
          country: intent.shippingAddress?.country || 'Pakistan',
        },
        items: orderItems,
        subtotal, discount, shippingFee, total,
        coupon: couponInfo,
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        orderStatus: 'order_placed',
        statusHistory: [{ status: 'order_placed', note: 'Order placed after email verification', at: new Date() }],
        notes: intent.notes || '',
      }], { session });
      order = created[0];

      // mark intent/challenge
      intent.status = 'completed';
      intent.verifiedAt = new Date();
      intent.completedAt = new Date();
      intent.order = order._id as any;
      await intent.save({ session });

      challenge.consumedAt = new Date();
      await challenge.save({ session });

      // clear cart
      if (intent.user) {
        await Cart.updateOne({ user: intent.user }, { $set: { items: [] } }, { session });
      } else if (input.cartToken) {
        await Cart.updateOne({ anonymousCartTokenHash: hashSha256(input.cartToken) }, { $set: { items: [] } }, { session });
      }
    });
  } finally {
    session.endSession();
  }

  // send confirmation email (outside tx)
  try {
    const itemsHtml = (order.items || []).map((it: any) => `<div style="padding:8px 0;border-bottom:1px solid #eee;font-size:13px;"><strong>${it.title}</strong> <span style="color:#666;">(${it.color}/${it.size}) x${it.quantity}</span> <span style="float:right;">PKR ${it.lineTotal}</span></div>`).join('');
    await sendOrderConfirmationEmail(order.email, order.customerName, order.orderNumber, `PKR ${order.total}`, itemsHtml);
  } catch (e) { console.error('[mail] order confirmation failed', (e as Error).message); }

  return { order, alreadyPlaced: false };
}

export async function getCheckoutStatus(intentId: string, checkoutToken: string) {
  const intent = await CheckoutIntent.findById(intentId).populate('order');
  if (!intent) throw new AppError(404, 'Checkout session not found.');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  return { status: intent.status, order: intent.order || null, email: intent.email };
}


