import crypto from 'crypto';
import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { Coupon } from '../models/Coupon.js';
import { CheckoutIntent } from '../models/CheckoutIntent.js';
import { EmailOtpChallenge } from '../models/EmailOtpChallenge.js';
import { Order } from '../models/Order.js';
import { EmailOutbox } from '../models/EmailOutbox.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { AppError } from '../utils/http.js';
import { generateOtp, generateToken, hashSha256, hashOtp, hashesEqual, normalizeEmail } from '../utils/crypto.js';
import { asObjectId } from '../utils/db.js';
import { resolveVariant } from '../utils/variants.js';
import { sendCheckoutOtpEmail } from './email.service.js';
import { enqueueOrderCreated, processEmailOutboxEvent } from './emailOutbox.service.js';
import { acquireOtpSendLock, enforceOtpRateLimits, refundOtpRateLimits, releaseOtpSendLock } from './otpRateLimit.service.js';
import { computeProductPricing } from '../utils/pricing.js';

const CHECKOUT_TTL_MS = 30 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const MAX_CHECKOUT_RESENDS = 5;
const OTP_SEND_LOCK_MS = 30 * 1000;
// Order is already committed when post-commit outbox delivery starts. Bound the
// inline wait so slow SMTP cannot turn a successful order into a 504 on Vercel;
// any remaining events stay in the outbox for the scheduled drain.
const CHECKOUT_EMAIL_FLUSH_MS = 2500;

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

function cartTokenHashes(token: string) {
  const primary = hashSha256(token);
  const legacy = crypto.createHash('sha256').update(token).digest('hex');
  return primary === legacy ? [primary] : [primary, legacy];
}

async function loadActiveCart(opts: { userId?: string; cartToken?: string }) {
  let cart: any = null;
  if (opts.userId) cart = await Cart.findOne({ user: asObjectId(opts.userId) });
  else if (opts.cartToken) cart = await Cart.findOne({ anonymousCartTokenHash: { $in: cartTokenHashes(opts.cartToken) } });
  if (!cart) return null;
  await cart.populate('items.product');
  return cart;
}

function unitPriceFor(product: any, variant?: any) {
  const basePrice = variant?.price != null ? Number(variant.price) : Number(product.price ?? 0);
  const pricing = computeProductPricing({
    price: basePrice,
    compareAtPrice: variant?.price == null ? product.compareAtPrice : null,
    salePrice: variant?.salePrice ?? (variant?.price == null ? product.salePrice : null),
    discountType: variant?.price == null ? product.discountType : null,
    discountValue: variant?.price == null ? product.discountValue : null,
    discountStartAt: variant?.price == null ? product.discountStartAt : null,
    discountEndAt: variant?.price == null ? product.discountEndAt : null,
    discountActive: variant?.price == null ? product.discountActive : false,
  });
  return pricing.finalPrice;
}

function validateCouponDoc(coupon: any, subtotal: number) {
  const now = new Date();
  if (!coupon || !coupon.active) throw new AppError(400, 'Coupon code is invalid.');
  if (coupon.startDate && coupon.startDate > now) throw new AppError(400, 'Coupon is not active yet.');
  if (coupon.expiryDate && coupon.expiryDate < now) throw new AppError(400, 'Coupon has expired.');
  if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) throw new AppError(400, 'Coupon usage limit reached.');
  if (subtotal < (coupon.minimumOrder || 0)) throw new AppError(400, `Minimum order for this coupon is ${coupon.minimumOrder}.`);
  if (coupon.discountType === 'percentage' && (coupon.discountValue < 0 || coupon.discountValue > 100)) throw new AppError(400, 'Coupon discount is invalid.');
  if (coupon.discountType === 'fixed' && coupon.discountValue < 0) throw new AppError(400, 'Coupon discount is invalid.');
}

function computeCouponDiscount(coupon: any, subtotal: number) {
  let discount = coupon.discountType === 'percentage'
    ? money((subtotal * Number(coupon.discountValue)) / 100)
    : money(Number(coupon.discountValue));
  if (coupon.maximumDiscount != null) discount = Math.min(discount, money(Number(coupon.maximumDiscount)));
  discount = Math.min(discount, subtotal);
  return Math.max(0, money(discount));
}

async function priceCart(cart: any, couponCode?: string) {
  const items: any[] = [];
  let subtotal = 0;
  for (const it of cart.items) {
    const p: any = it.product;
    if (!p || p.status !== 'active') throw new AppError(400, `Product is unavailable in your cart. Please review your cart.`);
    let variant = resolveVariant(p.variants as any[], { variantId: it.variantId, color: it.color, size: it.size });
    if ((p.variants || []).length > 0 && !variant) {
      variant = resolveVariant(p.variants as any[], { variantId: it.variantId }, { allowFallback: true, quantity: it.quantity });
      if (variant) console.warn(`[checkout] Re-matched stale variant for "${p.title}"`);
    }
    if ((p.variants || []).length > 0 && !variant) throw new AppError(400, `Selected variant is unavailable for ${p.title}.`);
    if (variant && variant.active === false) throw new AppError(400, `Selected variant is unavailable for ${p.title}.`);
    const available = variant ? Math.max(0, Number(variant.stock ?? 0)) : ((p as any).inventoryStock == null ? Number.POSITIVE_INFINITY : Math.max(0, Number((p as any).inventoryStock || 0))); // reservedStock not used as reservation lifecycle
    if (available < it.quantity) throw new AppError(400, `Insufficient stock for ${p.title}${it.color || it.size ? ` (${[it.color, it.size].filter(Boolean).join('/')})` : ''}.`);
    const unitPrice = money(unitPriceFor(p, variant));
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
    validateCouponDoc(coupon, subtotal);
    const safeCoupon = coupon!;
    discount = computeCouponDiscount(safeCoupon, subtotal);
    appliedCoupon = { code: safeCoupon.code, discountAmount: discount, _id: safeCoupon._id };
  }
  const shipCfg = await getShippingConfig();
  if (!shipCfg.codEnabled) throw new AppError(400, 'Cash on Delivery is currently disabled.');
  const shippingFee = shipCfg.freeShippingThreshold > 0 && (subtotal - discount) >= shipCfg.freeShippingThreshold ? 0 : shipCfg.shippingFee;
  const total = money(subtotal - discount + shippingFee);
  return { items, subtotal, discount, shippingFee, total, coupon: appliedCoupon ? { code: appliedCoupon.code, discountAmount: discount } : { code: '', discountAmount: 0 }, couponDocId: appliedCoupon?._id || null };
}

async function repriceIntentSnapshot(intent: any) {
  const cartLike = { items: (intent.validatedCartSnapshot || []).map((s: any) => ({ product: s.product, quantity: s.quantity, variantId: s.variantId, color: s.color, size: s.size })) } as any;
  for (const it of cartLike.items) { it.product = await Product.findById(it.product); }
  return priceCart(cartLike, intent.coupon?.code || '');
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
  acceptedPricingTotal?: number; acceptPriceChange?: boolean;
}) {
  if (!input.email || !input.customerName || !input.phone || !input.address?.line1 || !input.address?.city) {
    throw new AppError(400, 'Please fill in all required contact and delivery fields.');
  }
  let cart = await loadActiveCart({ userId: input.userId, cartToken: input.cartToken });
  if ((!cart || !cart.items?.length) && Array.isArray(input.items) && input.items.length > 0) {
    cart = { items: input.items.map((it) => ({ product: it.productId, variantId: it.variantId || '', color: it.color || '', size: it.size || '', quantity: Math.max(1, Math.floor(Number(it.quantity || 1))) })) } as any;
    for (const it of cart.items as any[]) { it.product = await Product.findById(it.product); }
  }
  if (!cart || !cart.items?.length) throw new AppError(400, 'Cart not found.');
  const pricing = await priceCart(cart, input.couponCode);
  // Checkout tokens are independent of the guest cart token. Deriving the token
  // from cartToken made every retry or delivery-details edit reuse the same
  // CheckoutIntent, carrying over stale price-confirmation and OTP-resend state.
  const token = generateToken(24);
  const checkoutTokenHash = hashSha256(token);
  const previousTotal = 0;
  const pricingChanged = false;
  const acceptedProvided = input.acceptedPricingTotal != null ? money(Number(input.acceptedPricingTotal)) : null;
  const explicitAccept = input.acceptPriceChange === true;
  // stale/invalid acceptance: client must accept the CURRENT total
  const acceptedMatchesCurrent = acceptedProvided == null ? explicitAccept : Math.abs(acceptedProvided - money(pricing.total)) < 0.01;
  const requiresPriceConfirmation = pricingChanged && !(explicitAccept && acceptedMatchesCurrent);
  if (explicitAccept && !acceptedMatchesCurrent) {
    throw new AppError(409, 'Accepted total does not match the latest pricing. Please review the updated total.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: { subtotal: pricing.subtotal, discount: pricing.discount, shippingFee: pricing.shippingFee, total: pricing.total }, total: pricing.total, requiresPriceConfirmation: true, pricingChanged });
  }
  // If client provided an accepted total that doesn't match current pricing, force confirmation.
  const firstTimeMismatch = acceptedProvided != null && Math.abs(acceptedProvided - money(pricing.total)) >= 0.01 && !explicitAccept;
  const finalRequiresPriceConfirmation = requiresPriceConfirmation || firstTimeMismatch;
  const finalStatus = finalRequiresPriceConfirmation ? 'price_confirmation_required' : 'pending_otp';
  const payload: any = {
    checkoutTokenHash,
    email: normalizeEmail(input.email),
    user: input.userId || null,
    shippingAddress: { name: input.customerName, phone: input.phone, line1: input.address.line1, line2: input.address.line2 || '', city: input.address.city, state: input.address.state || '', postalCode: input.address.postalCode || '', country: input.address.country || 'Pakistan' },
    validatedCartSnapshot: pricing.items,
    coupon: pricing.coupon,
    pricingSnapshot: { subtotal: pricing.subtotal, discount: pricing.discount, shippingFee: pricing.shippingFee, total: pricing.total },
    notes: String(input.notes || '').slice(0, 1000),
    status: finalStatus,
    requiresPriceConfirmation: finalRequiresPriceConfirmation,
    acceptedPricingTotal: finalRequiresPriceConfirmation ? (acceptedProvided ?? pricing.total) : pricing.total,
    priceConfirmedAt: input.acceptPriceChange === true ? new Date() : null,
    expiresAt: new Date(Date.now() + CHECKOUT_TTL_MS),
    verifiedAt: null,
    completedAt: null,
    order: null,
  };
  const intent = await CheckoutIntent.create(payload);
  return { intentId: String(intent._id), checkoutToken: token, expiresAt: intent.expiresAt, pricing: { subtotal: pricing.subtotal, discount: pricing.discount, shippingFee: pricing.shippingFee, total: pricing.total }, items: pricing.items.map(i => ({ title: i.title, quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal, image: i.image, color: i.color, size: i.size })), email: intent.email, requiresPriceConfirmation: finalRequiresPriceConfirmation, pricingChanged: firstTimeMismatch, previousAcceptedTotal: firstTimeMismatch ? (acceptedProvided || null) : null, status: finalStatus };
}

function isProvableServerSideMailFailure(error: any) {
  const code = String(error?.code || '');
  const category = String(error?.details?.category || '');
  if (code === 'EMAIL_NOT_CONFIGURED') return true;
  // Only refund pre-acceptance transport failures; never refund invalid
  // recipients or ambiguous timeouts where the provider may have accepted.
  return code === 'EMAIL_DELIVERY_RETRYABLE'
    && ['connect_failed', 'connect_timeout', 'auth_failed', 'smtp_session_state', 'smtp_4xx'].includes(category);
}

export async function sendCheckoutOtp(input: { intentId: string; checkoutToken: string; email: string; ip?: string }) {
  const intent = await CheckoutIntent.findById(input.intentId);
  if (!intent) throw new AppError(404, 'Checkout session has expired. Please restart checkout.', 'CHECKOUT_INACTIVE');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(input.checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  // Price confirmation must be reported specifically, never as an inactive
  // checkout session (the generic status check used to mask this 409 as 400).
  if ((intent as any).requiresPriceConfirmation || intent.status === 'price_confirmation_required') throw new AppError(409, 'Price changed. Please review and confirm the updated total before requesting OTP.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: intent.pricingSnapshot, total: (intent as any).pricingSnapshot?.total, requiresPriceConfirmation: true });
  if (!['pending_otp', 'otp_sent'].includes(intent.status)) throw new AppError(400, 'This checkout session is no longer active. Please restart checkout.', 'CHECKOUT_INACTIVE');
  if (intent.expiresAt.getTime() < Date.now()) { intent.status = 'expired'; await intent.save(); throw new AppError(400, 'Checkout session expired. Please place order again.', 'CHECKOUT_EXPIRED'); }
  const email = normalizeEmail(input.email);
  if (email !== intent.email) throw new AppError(400, 'Email does not match this checkout session.');

  // Cross-intent send lock prevents double submits from spending quota and
  // sending multiple codes to the same email concurrently.
  const sendLock = await acquireOtpSendLock('checkout', email);
  if (!sendLock) throw new AppError(429, 'A verification request is already being processed. Please wait a moment.', 'OTP_SEND_IN_PROGRESS');
  let quotaConsumed = false;
  try {
    await enforceOtpRateLimits({ purpose: 'checkout', email, ip: input.ip, emailLimit: 5, ipLimit: 40 });
    quotaConsumed = true;

    const now = new Date();
    const lockUntil = new Date(now.getTime() + OTP_SEND_LOCK_MS);
    const claimedIntent = await CheckoutIntent.findOneAndUpdate(
      {
        _id: intent._id,
        status: { $in: ['pending_otp', 'otp_sent'] },
        expiresAt: { $gt: now },
        $or: [{ otpSendLockUntil: null }, { otpSendLockUntil: { $lte: now } }, { otpSendLockUntil: { $exists: false } }],
      },
      { $set: { otpSendLockUntil: lockUntil } },
      { returnDocument: 'after' }
    );
    if (!claimedIntent) throw new AppError(429, 'A verification request is already being processed. Please wait a moment.', 'OTP_SEND_IN_PROGRESS');

    const last = await EmailOtpChallenge.findOne({ email, purpose: 'checkout', associatedCheckoutIntent: intent._id, consumedAt: null }).sort({ createdAt: -1 });
    if (last && last.resendAvailableAt.getTime() > Date.now()) {
      const wait = Math.ceil((last.resendAvailableAt.getTime() - Date.now()) / 1000);
      await CheckoutIntent.updateOne({ _id: intent._id, otpSendLockUntil: lockUntil }, { $set: { otpSendLockUntil: null } });
      throw new AppError(429, `Please wait ${wait}s before requesting another code.`, 'OTP_RESEND_COOLDOWN');
    }
    if (last && Number((claimedIntent as any).otpResendCount || 0) >= MAX_CHECKOUT_RESENDS) {
      await CheckoutIntent.updateOne({ _id: intent._id, otpSendLockUntil: lockUntil }, { $set: { otpSendLockUntil: null } });
      throw new AppError(429, 'You have requested too many verification codes. Please restart checkout later.', 'OTP_RESEND_LIMIT');
    }

    const otp = generateOtp();
    let challenge: any = null;
    try {
      challenge = await EmailOtpChallenge.create({
        email, purpose: 'checkout', hashedOtp: hashOtp(otp, 'checkout', email),
        expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0, maxAttempts: 5,
        resendAvailableAt: new Date(Date.now() + RESEND_MS), associatedCheckoutIntent: intent._id,
      });
      await sendCheckoutOtpEmail(email, otp, `checkout:${challenge._id}`);
      await EmailOtpChallenge.updateMany({ _id: { $ne: challenge._id }, email, purpose: 'checkout', associatedCheckoutIntent: intent._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
      await CheckoutIntent.updateOne(
        { _id: intent._id, otpSendLockUntil: lockUntil },
        { $set: { status: 'otp_sent', otpSendLockUntil: null }, ...(last ? { $inc: { otpResendCount: 1 } } : {}) }
      );
    } catch (error) {
      if (challenge?._id) await EmailOtpChallenge.deleteOne({ _id: challenge._id, consumedAt: null }).catch(() => undefined);
      await CheckoutIntent.updateOne({ _id: intent._id, otpSendLockUntil: lockUntil }, { $set: { otpSendLockUntil: null } }).catch(() => undefined);
      if (quotaConsumed && isProvableServerSideMailFailure(error)) {
        await refundOtpRateLimits({ purpose: 'checkout', email, ip: input.ip }).catch(() => undefined);
        quotaConsumed = false;
      }
      throw error;
    }
    return { message: 'Verification code sent to your email.', expiresInSeconds: 300 };
  } finally {
    await releaseOtpSendLock(sendLock).catch(() => undefined);
  }
}

export async function verifyCheckoutOtpAndPlaceOrder(input: { intentId: string; checkoutToken: string; email: string; otp: string; cartToken?: string; ip?: string }) {
  const email = normalizeEmail(input.email);
  await enforceOtpRateLimits({ purpose: 'checkout', action: 'verify', email, ip: input.ip, emailLimit: 10, ipLimit: 60, windowMs: 15 * 60 * 1000 });
  const intent = await CheckoutIntent.findById(asObjectId(input.intentId, 'intentId'));
  if (!intent) throw new AppError(404, 'Checkout session has expired. Please restart checkout.', 'CHECKOUT_INACTIVE');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(input.checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  if (intent.status === 'completed' && intent.order) {
    const existing = await Order.findById(intent.order);
    if (existing) return { order: existing, alreadyPlaced: true };
  }
  const challenge = await EmailOtpChallenge.findOne({ email, purpose: 'checkout', associatedCheckoutIntent: intent._id, consumedAt: null }).sort({ createdAt: -1 });
  if (!challenge) throw new AppError(400, 'Verification code not found. Please request a new code.', 'OTP_NOT_FOUND');
  if (challenge.expiresAt.getTime() < Date.now()) throw new AppError(400, 'Verification code expired. Please request a new code.', 'OTP_EXPIRED');
  if (challenge.attempts >= challenge.maxAttempts) throw new AppError(429, 'Too many invalid attempts. Please request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  if (!hashesEqual(challenge.hashedOtp, hashOtp(input.otp.trim(), 'checkout', email))) {
    await EmailOtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: challenge.maxAttempts } }, { $inc: { attempts: 1 } });
    throw new AppError(400, 'Invalid verification code.', 'OTP_INVALID');
  }
  if ((intent as any).requiresPriceConfirmation || intent.status === 'price_confirmation_required') throw new AppError(409, 'Price changed. Please review and confirm the updated total before verifying OTP.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: intent.pricingSnapshot, total: (intent as any).pricingSnapshot?.total, requiresPriceConfirmation: true });
  if (!['otp_sent','pending_otp','verified','otp_verified'].includes(intent.status)) throw new AppError(400, 'Checkout session is no longer active.');
  if (intent.expiresAt.getTime() < Date.now()) { intent.status = 'expired'; await intent.save(); throw new AppError(400, 'Checkout session expired. Please restart checkout.', 'CHECKOUT_EXPIRED'); }
  if (intent.email !== email) throw new AppError(400, 'Email mismatch.');

  // Revalidate live pricing before consuming OTP/placing order (covers price change after OTP issuance).
  const repriced = await repriceIntentSnapshot(intent);
  const snapTotal = money(Number((intent as any).pricingSnapshot?.total ?? 0));
  const acceptedTotal = money(Number((intent as any).acceptedPricingTotal ?? 0));
  if (
    Math.abs(money(repriced.total) - snapTotal) >= 0.01 ||
    (acceptedTotal > 0 && Math.abs(money(repriced.total) - acceptedTotal) >= 0.01)
  ) {
    intent.status = 'price_confirmation_required' as any;
    (intent as any).requiresPriceConfirmation = true;
    (intent as any).pricingSnapshot = { subtotal: repriced.subtotal, discount: repriced.discount, shippingFee: repriced.shippingFee, total: repriced.total };
    (intent as any).coupon = repriced.coupon;
    (intent as any).validatedCartSnapshot = repriced.items as any;
    await intent.save();
    throw new AppError(409, 'Price changed. Please review and confirm the updated total before placing the order.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: (intent as any).pricingSnapshot, total: repriced.total, requiresPriceConfirmation: true, pricingChanged: true });
  }

  let order: any = null;
  let orderEmailEventKeys: string[] = [];
  const runPlacement = async (session?: mongoose.ClientSession) => {
      const deductedItems: Array<{ productId: any; variantId?: string; quantity: number }> = [];
      let incrementedCouponId: any = null;
      let lockedIntentRef: any = null;
      let createdOrderId: any = null;
      const compensateStandalone = async () => {
        if (session) return;
        if (createdOrderId) {
          try {
            await EmailOutbox.deleteMany({ order: createdOrderId });
            await Order.deleteOne({ _id: createdOrderId });
          } catch (rbErr) { console.error('[checkout] order rollback failed', (rbErr as Error).message); }
        }
        for (const d of deductedItems) {
          try {
            if (d.variantId) {
              await Product.updateOne({ _id: d.productId, 'variants._id': d.variantId }, { $inc: { 'variants.$.stock': d.quantity } });
            } else {
              await Product.updateOne({ _id: d.productId, inventoryStock: { $ne: null } }, { $inc: { inventoryStock: d.quantity } });
            }
          } catch (rbErr) { console.error('[checkout] stock rollback failed', (rbErr as Error).message); }
        }
        if (lockedIntentRef) {
          try {
            await InventoryHistory.deleteMany({ 'meta.checkoutIntentId': String(lockedIntentRef._id), orderNumber: '' });
          } catch (rbErr) { console.error('[checkout] history rollback failed', (rbErr as Error).message); }
        }
        if (incrementedCouponId) {
          try {
            await Coupon.updateOne({ _id: incrementedCouponId, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
          } catch (rbErr) { console.error('[checkout] coupon rollback failed', (rbErr as Error).message); }
        }
        if (lockedIntentRef && lockedIntentRef.status === 'order_creating') {
          try {
            lockedIntentRef.status = (lockedIntentRef as any).requiresPriceConfirmation ? 'price_confirmation_required' : 'otp_sent';
            await lockedIntentRef.save();
          } catch (rbErr) { console.error('[checkout] intent rollback failed', (rbErr as Error).message); }
        }
      };

      const lockedIntent: any = await CheckoutIntent.findOneAndUpdate(
        { _id: intent._id, status: { $in: ['otp_sent','pending_otp','verified','otp_verified'] }, order: null },
        { $set: { status: 'order_creating' } },
        session ? ({ returnDocument: 'after', session } as any) : ({ returnDocument: 'after' } as any)
      );
      if (!lockedIntent) {
        const qDone = CheckoutIntent.findById(intent._id); const done = await (session ? qDone.session(session as any) : qDone);
        if (done?.order) { order = await Order.findById(done.order).session(session as any); return; }
        throw new AppError(409, 'This checkout has already been processed. Please refresh the page.');
      }
      lockedIntentRef = lockedIntent;
      try {
      const claimedChallenge = await EmailOtpChallenge.findOneAndUpdate(
        {
          _id: challenge._id,
          email,
          purpose: 'checkout',
          associatedCheckoutIntent: lockedIntent._id,
          consumedAt: null,
          expiresAt: { $gt: new Date() },
          attempts: { $lt: challenge.maxAttempts },
        },
        { $set: { consumedAt: new Date() } },
        (session ? { returnDocument: 'after', session } : { returnDocument: 'after' }) as any
      );
      if (!claimedChallenge) throw new AppError(400, 'Verification code has expired or has already been used. Please request a new code.', 'OTP_ALREADY_USED');
      if ((lockedIntent as any).requiresPriceConfirmation) throw new AppError(409, 'Price changed. Please confirm the updated total before placing the order.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: lockedIntent.pricingSnapshot, total: (lockedIntent as any).pricingSnapshot?.total });

      let subtotal = 0;
      const orderItems: any[] = [];
      for (const snap of (lockedIntent.validatedCartSnapshot || []) as any[]) {
        const product = await Product.findById(snap.product).session(session as any);
        if (!product || product.status !== 'active') throw new AppError(400, `${snap.title} is no longer available.`);
        let variant = resolveVariant(product.variants as any[], { variantId: snap.variantId, sku: snap.sku, color: snap.color, size: snap.size });
        if ((product.variants || []).length > 0 && !variant) {
          variant = resolveVariant(product.variants as any[], { variantId: snap.variantId, sku: snap.sku }, { allowFallback: true, quantity: snap.quantity });
          if (variant) console.warn(`[checkout] Re-matched stale variant at order placement for "${product.title}"`);
        }
        if ((product.variants || []).length > 0 && !variant) throw new AppError(400, `Variant unavailable for ${product.title}.`);
        if (variant && variant.active === false) throw new AppError(400, `Variant unavailable for ${product.title}.`);
        const unitPrice = money(unitPriceFor(product, variant));
        const lineTotal = money(unitPrice * snap.quantity);
        subtotal = money(subtotal + lineTotal);
        orderItems.push({
          product: product._id, title: product.title, slug: product.slug,
          image: product.images?.[0]?.url || snap.image || '', sku: variant?.sku || product.sku || '',
          variantId: String(variant?._id || snap.variantId || ''), color: snap.color || variant?.color || '', size: snap.size || variant?.size || '',
          quantity: snap.quantity, unitPrice, lineTotal,
        });
        if (variant) {
          const prevStock = Number((variant as any).stock ?? 0);
          const upd = await Product.updateOne(
            { _id: product._id, variants: { $elemMatch: { _id: variant._id, stock: { $gte: snap.quantity }, active: { $ne: false } } } },
            { $inc: { 'variants.$.stock': -snap.quantity } },
            (session ? { session } : {}) as any
          );
          if (upd.modifiedCount !== 1) throw new AppError(409, `Stock changed for ${product.title}. Please try again.`);
          deductedItems.push({ productId: product._id, variantId: String(variant._id), quantity: Number(snap.quantity) });
          await InventoryHistory.create([{ product: product._id, variantId: String(variant._id || ''), sku: variant.sku || '', productTitle: product.title, variantLabel: [snap.color || variant.color, snap.size || variant.size].filter(Boolean).join(' / '), previousStock: prevStock, newStock: prevStock - Number(snap.quantity || 0), quantityChanged: -Number(snap.quantity || 0), adjustmentType: 'order_deduction', reason: 'Order placed (COD checkout)', orderNumber: '', meta: { checkoutIntentId: String(lockedIntent._id) } }], (session ? { session, ordered: true } : { ordered: true }) as any);
        } else if ((product as any).inventoryStock != null) {
          const prevStock = Number((product as any).inventoryStock || 0);
          const upd = await Product.updateOne({ _id: product._id, inventoryStock: { $gte: snap.quantity } }, { $inc: { inventoryStock: -snap.quantity } }, (session ? { session } : {}) as any);
          if (upd.modifiedCount !== 1) throw new AppError(409, `Stock changed for ${product.title}. Please try again.`);
          deductedItems.push({ productId: product._id, quantity: Number(snap.quantity) });
          await InventoryHistory.create([{ product: product._id, variantId: '', sku: product.sku || '', productTitle: product.title, variantLabel: '', previousStock: prevStock, newStock: prevStock - Number(snap.quantity || 0), quantityChanged: -Number(snap.quantity || 0), adjustmentType: 'order_deduction', reason: 'Order placed (COD checkout)', orderNumber: '', meta: { checkoutIntentId: String(lockedIntent._id) } }], (session ? { session, ordered: true } : { ordered: true }) as any);
        }
      }

      let discount = 0;
      let couponInfo: any = { code: '', discountAmount: 0 };
      if (lockedIntent.coupon?.code) {
        const coupon = await Coupon.findOne({ code: lockedIntent.coupon.code, active: true }).session(session as any);
        if (!coupon) throw new AppError(400, 'Coupon is no longer valid.');
        validateCouponDoc(coupon, subtotal);
        if (coupon.usageLimit > 0) {
          const inc = await Coupon.updateOne({ _id: coupon._id, $or: [{ usageLimit: 0 }, { usageCount: { $lt: coupon.usageLimit } }] }, { $inc: { usageCount: 1 } }, (session ? { session } : {}) as any);
          if (inc.modifiedCount !== 1) throw new AppError(400, 'Coupon usage limit reached.');
        } else {
          await Coupon.updateOne({ _id: coupon._id }, { $inc: { usageCount: 1 } }, (session ? { session } : {}) as any);
        }
        incrementedCouponId = coupon._id;
        discount = computeCouponDiscount(coupon, subtotal);
        couponInfo = { code: coupon.code, discountAmount: discount };
      }
      const shipCfg = await getShippingConfig();
      const shippingFee = shipCfg.freeShippingThreshold > 0 && (subtotal - discount) >= shipCfg.freeShippingThreshold ? 0 : shipCfg.shippingFee;
      const total = money(subtotal - discount + shippingFee);

      const snapTotal = money(Number((lockedIntent as any).pricingSnapshot?.total ?? 0));
      const lockedAccepted = money(Number((lockedIntent as any).acceptedPricingTotal ?? 0));
      if (
        (snapTotal > 0 && Math.abs(snapTotal - total) >= 0.01) ||
        (lockedAccepted > 0 && Math.abs(lockedAccepted - total) >= 0.01)
      ) {
        lockedIntent.status = 'price_confirmation_required' as any;
        (lockedIntent as any).requiresPriceConfirmation = true;
        (lockedIntent as any).pricingSnapshot = { subtotal, discount, shippingFee, total };
        (lockedIntent as any).coupon = couponInfo;
        await lockedIntent.save((session ? { session } : {}) as any);
        throw new AppError(409, 'Price changed before order placement. Please review and confirm the updated total.', 'PRICE_CONFIRMATION_REQUIRED', { pricing: { subtotal, discount, shippingFee, total }, total, requiresPriceConfirmation: true });
      }

      const orderNumber = makeOrderNumber();
      const created = await Order.create([{
        orderNumber,
        user: lockedIntent.user || null,
        customerName: lockedIntent.shippingAddress?.name || '',
        email: lockedIntent.email,
        phone: lockedIntent.shippingAddress?.phone || '',
        emailVerifiedForOrder: true,
        shippingAddress: {
          line1: lockedIntent.shippingAddress?.line1 || '',
          line2: lockedIntent.shippingAddress?.line2 || '',
          city: lockedIntent.shippingAddress?.city || '',
          state: lockedIntent.shippingAddress?.state || '',
          postalCode: lockedIntent.shippingAddress?.postalCode || '',
          country: lockedIntent.shippingAddress?.country || 'Pakistan',
        },
        items: orderItems,
        subtotal, discount, shippingFee, total,
        coupon: couponInfo,
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        orderStatus: 'order_placed',
        statusHistory: [{ status: 'order_placed', note: 'Order placed after email verification', at: new Date() }],
        notes: lockedIntent.notes || '',
      }], (session ? { session } : {}) as any);
      order = created[0];
      createdOrderId = order._id;
      orderEmailEventKeys = await enqueueOrderCreated(order, session);

      await InventoryHistory.updateMany({ 'meta.checkoutIntentId': String(lockedIntent._id), orderNumber: '' }, { $set: { orderNumber: order.orderNumber, order: order._id } }, (session ? { session } : {}) as any);

      lockedIntent.status = 'completed';
      lockedIntent.verifiedAt = new Date();
      lockedIntent.completedAt = new Date();
      lockedIntent.order = order._id as any;
      (lockedIntent as any).requiresPriceConfirmation = false;
      await lockedIntent.save((session ? { session } : {}) as any);

      if (lockedIntent.user) {
        await Cart.updateOne({ user: lockedIntent.user }, { $set: { items: [] } }, session ? (session ? { session } : {}) as any : {});
      } else if (input.cartToken) {
        await Cart.updateOne({ anonymousCartTokenHash: { $in: cartTokenHashes(input.cartToken) } }, { $set: { items: [] } }, session ? (session ? { session } : {}) as any : {});
      }
      } catch (placementErr) {
        await compensateStandalone();
        throw placementErr;
      }
  };

  const session = await mongoose.startSession();
  try {
    try {
      await session.withTransaction(async () => { await runPlacement(session); });
    } catch (txErr: any) {
      // Driver 6.x wraps the standalone error in "This MongoDB deployment does
      // not support retryable writes", with the original IllegalOperation code 20
      // in originalError. Detect both shapes so standalone/local dev can place
      // orders instead of returning 500.
      const msg = `${txErr?.message || ''} ${txErr?.originalError?.message || ''}`.toLowerCase();
      const standaloneTxUnsupported =
        msg.includes('transaction numbers are only allowed') ||
        msg.includes('does not support retryable writes') ||
        msg.includes('replica set') ||
        msg.includes('mongos');
      if (standaloneTxUnsupported) {
        // Standalone Mongo (e.g. local test) fallback: atomic operators still protect stock/coupon.
        await runPlacement(undefined);
      } else {
        throw txErr;
      }
    }
  } finally {
    session.endSession();
  }

  // Try queued order emails immediately after commit, but never let slow SMTP
  // exceed the serverless function budget after the order is already saved.
  // Unfinished events revert to pending so the outbox scheduler delivers them.
  if (orderEmailEventKeys.length > 0) {
    const emailFlush = Promise.allSettled(orderEmailEventKeys.map((eventKey) => processEmailOutboxEvent(eventKey)));
    const budget = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, CHECKOUT_EMAIL_FLUSH_MS);
      if (typeof (timer as any).unref === 'function') (timer as any).unref();
    });
    await Promise.race([emailFlush, budget]);
  }

  return { order, alreadyPlaced: false };
}

export async function getCheckoutStatus(intentId: string, checkoutToken: string) {
  const intent = await CheckoutIntent.findById(intentId).populate('order');
  if (!intent) throw new AppError(404, 'Checkout session not found.');
  if (!hashesEqual(intent.checkoutTokenHash, hashSha256(checkoutToken))) throw new AppError(403, 'Invalid checkout session.');
  return { status: intent.status, order: intent.order || null, email: intent.email, pricing: (intent as any).pricingSnapshot || null, requiresPriceConfirmation: Boolean((intent as any).requiresPriceConfirmation || intent.status === 'price_confirmation_required'), acceptedPricingTotal: (intent as any).acceptedPricingTotal || 0 };
}

export async function getCheckoutIntentPublic(intentId: string, checkoutToken: string) {
  return getCheckoutStatus(intentId, checkoutToken);
}



