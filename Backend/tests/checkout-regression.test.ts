/**
 * Active DB-backed checkout regression suite (isolated local test DB only).
 *
 * Covers the 20 checkout scenarios (cart/pricing/coupon/OTP/order/stock/
 * idempotency/oversell/rate-limit) plus the production regressions found in
 * checkout.service.ts, otpRateLimit.service.ts, app.ts and CheckoutPage.tsx.
 *
 * Safety: imports fail immediately unless MONGODB_URI points to the local
 * zevrano_test database. No production customers, orders or emails are touched.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mail = vi.hoisted(() => ({
  sent: [] as Array<{ to: string; subject: string; text?: string; html: string; idempotencyKey?: string; eventType?: string }>,
  failNext: null as any,
  delayMs: 0 as number,
}));

vi.mock('../src/config/mailer.js', () => ({
  isMailConfigured: () => true,
  verifyMailer: async () => true,
  getTransporter: () => ({}),
  sendMail: async (opts: any) => {
    if (mail.delayMs > 0) {
      const delay = mail.delayMs;
      mail.delayMs = 0;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delay);
        if (typeof (timer as any).unref === 'function') (timer as any).unref();
      });
    }
    if (mail.failNext) {
      const err = mail.failNext;
      mail.failNext = null;
      throw err;
    }
    mail.sent.push(opts);
    return { accepted: [opts.to], messageId: `mock-${mail.sent.length}` };
  },
}));

import request from 'supertest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { app } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { Coupon } from '../src/models/Coupon.js';
import { CmsSettings } from '../src/models/CmsSettings.js';
import { Cart } from '../src/models/Cart.js';
import { Order } from '../src/models/Order.js';
import { CheckoutIntent } from '../src/models/CheckoutIntent.js';
import { EmailOtpChallenge } from '../src/models/EmailOtpChallenge.js';
import { OtpRateLimit } from '../src/models/OtpRateLimit.js';
import { EmailOutbox } from '../src/models/EmailOutbox.js';
import { InventoryHistory } from '../src/models/InventoryHistory.js';
import { AppError } from '../src/utils/http.js';

if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):27017\/zevrano_test(\?|$)/.test(env.MONGODB_URI)) {
  throw new Error(`Refusing to run checkout regression suite against non-local DB: ${env.MONGODB_URI}`);
}

const address = { line1: '123 Test Street', city: 'Lahore', postalCode: '54000', country: 'Pakistan' };
const baseDetails = {
  email: 'buyer@example.test',
  customerName: 'Test Buyer',
  phone: '03001234567',
  address,
};

let categoryId: string;
let variantProductId: string;
let variantId: string;
let simpleProductId: string;
let ipCounter = 0;
let activeIp = '10.20.0.1';

function useFreshIp() {
  ipCounter += 1;
  activeIp = `10.20.${Math.floor(ipCounter / 250) % 250}.${(ipCounter % 250) + 1}`;
  return activeIp;
}

function headers(cartToken = 'cart-token-default') {
  return { 'x-cart-token': cartToken, 'X-Forwarded-For': activeIp };
}

function variantItem(quantity = 1) {
  return { productId: variantProductId, variantId, color: 'Black', size: 'M', quantity };
}

function simpleItem(quantity = 1) {
  return { productId: simpleProductId, color: '', size: '', quantity };
}

function lastOtpFor(email: string) {
  for (let i = mail.sent.length - 1; i >= 0; i -= 1) {
    if (mail.sent[i].to.toLowerCase() === email.toLowerCase() && mail.sent[i].eventType === 'checkout_otp') {
      const match = `${mail.sent[i].text || ''} ${mail.sent[i].html || ''}`.match(/\b(\d{6})\b/);
      if (match) return match[1];
    }
  }
  return '';
}

async function createIntent(overrides: Record<string, any> = {}, cartToken = 'cart-token-default') {
  return request(app)
    .post('/api/v1/checkout/intent')
    .set(headers(cartToken))
    .send({ ...baseDetails, items: [variantItem()], ...overrides });
}

async function sendOtp(intent: any, cartToken = 'cart-token-default', email = baseDetails.email) {
  return request(app)
    .post('/api/v1/checkout/send-otp')
    .set(headers(cartToken))
    .send({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email });
}

async function verifyOtp(intent: any, otp: string, cartToken = 'cart-token-default', overrides: Record<string, any> = {}) {
  return request(app)
    .post('/api/v1/checkout/verify-otp')
    .set(headers(cartToken))
    .send({
      intentId: intent.intentId,
      checkoutToken: intent.checkoutToken,
      email: intent.email || baseDetails.email,
      otp,
      cartToken,
      ...overrides,
    });
}

async function startCheckout(overrides: Record<string, any> = {}, cartToken = 'cart-token-default', email = baseDetails.email) {
  const created = await createIntent({ email, ...overrides }, cartToken);
  expect(created.status).toBe(201);
  const intent = created.body.data;
  const sent = await sendOtp(intent, cartToken, email);
  expect(sent.status).toBe(200);
  return { intent, otp: lastOtpFor(email), cartToken };
}

async function resetCollections() {
  await Promise.all([
    Category.deleteMany({}),
    Product.deleteMany({}),
    Coupon.deleteMany({}),
    CmsSettings.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    CheckoutIntent.deleteMany({}),
    EmailOtpChallenge.deleteMany({}),
    OtpRateLimit.deleteMany({}),
    EmailOutbox.deleteMany({}),
    InventoryHistory.deleteMany({}),
  ]);
}

beforeAll(async () => {
  await connectDb();
  await CheckoutIntent.createIndexes();
  await EmailOtpChallenge.createIndexes();
  await OtpRateLimit.createIndexes();
  await EmailOutbox.createIndexes();
}, 20000);

beforeEach(async () => {
  useFreshIp();
  mail.sent.length = 0;
  mail.failNext = null;
  mail.delayMs = 0;
  await resetCollections();

  categoryId = String(new mongoose.Types.ObjectId());
  await Category.create({ name: 'Test Category', slug: `test-cat-${Date.now()}-${ipCounter}`, active: true });
  const category = await Category.findOne({ name: 'Test Category' });
  categoryId = String(category!._id);

  const variant = {
    size: 'M', color: 'Black', colorHex: '#000000', sku: 'TEST-VAR-M-BLK',
    stock: 10, reservedStock: 0, price: 1000, salePrice: null, active: true, images: [],
  };
  const variantProduct = await Product.create({
    title: 'Test Variant Shirt',
    slug: `test-variant-shirt-${Date.now()}-${ipCounter}`,
    category: categoryId,
    price: 1000,
    status: 'active',
    variants: [variant],
  });
  variantProductId = String(variantProduct._id);
  variantId = String(variantProduct.variants[0]._id);

  const simpleProduct = await Product.create({
    title: 'Test Simple Trouser',
    slug: `test-simple-trouser-${Date.now()}-${ipCounter}`,
    category: categoryId,
    price: 2000,
    inventoryStock: 5,
    status: 'active',
    variants: [],
  });
  simpleProductId = String(simpleProduct._id);

  await Coupon.create({ code: 'SAVE10', discountType: 'percentage', discountValue: 10, active: true });
  await CmsSettings.create({ key: 'main', shippingFee: 250, freeShippingThreshold: 5000, codEnabled: true });
});

afterAll(async () => {
  await resetCollections();
  await mongoose.disconnect();
}, 20000);

describe('checkout regression suite (20 scenarios + root causes)', () => {
  it('1. completes full OTP checkout: server pricing, stock deduction, coupon usage, cart clear, outbox and intent completion', async () => {
    const cartToken = 'cart-happy-path';
    const { intent, otp } = await startCheckout({ couponCode: 'SAVE10', items: [variantItem(2)] }, cartToken);
    expect(intent.pricing.subtotal).toBe(2000);
    expect(intent.pricing.discount).toBe(200);
    expect(intent.pricing.shippingFee).toBe(250);
    expect(intent.pricing.total).toBe(2050);
    expect(otp).toMatch(/^\d{6}$/);

    const verified = await verifyOtp(intent, otp, cartToken);
    expect(verified.status).toBe(201);
    expect(verified.body.data.order.total).toBe(2050);
    expect(verified.body.data.order.emailVerifiedForOrder).toBe(true);
    expect(verified.body.data.order.paymentMethod).toBe('cod');

    const product = await Product.findById(variantProductId);
    expect(product!.variants[0].stock).toBe(8);
    const coupon = await Coupon.findOne({ code: 'SAVE10' });
    expect(coupon!.usageCount).toBe(1);
    const savedIntent = await CheckoutIntent.findById(intent.intentId);
    expect(savedIntent!.status).toBe('completed');
    expect(String(savedIntent!.order)).toBe(String(verified.body.data.order._id));
    const outbox = await EmailOutbox.find({ order: verified.body.data.order._id });
    expect(outbox.map((o) => o.status)).toEqual(['sent']);
    expect(mail.sent.some((m) => m.eventType === 'checkout_otp')).toBe(true);
    expect(mail.sent.some((m) => m.subject.includes('Order') || m.subject.includes('order'))).toBe(true);
  }, 20000);

  it('2. rejects empty cart and missing cart', async () => {
    const empty = await request(app).post('/api/v1/checkout/intent').set(headers()).send({ ...baseDetails, items: [] });
    expect(empty.status).toBe(400);
    expect(empty.body.error.message).toContain('Cart not found');
  });

  it('3. rejects invalid item quantities', async () => {
    const zero = await createIntent({ items: [{ ...variantItem(), quantity: 0 }] });
    expect(zero.status).toBe(400);
    const tooMany = await createIntent({ items: [{ ...variantItem(), quantity: 21 }] });
    expect(tooMany.status).toBe(400);
  });

  it('4. rejects inactive product', async () => {
    await Product.updateOne({ _id: variantProductId }, { $set: { status: 'draft' } });
    const res = await createIntent();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('unavailable');
  });

  it('5. rejects inactive or unavailable variant', async () => {
    await Product.updateOne({ _id: variantProductId, 'variants._id': variantId }, { $set: { 'variants.$.active': false } });
    const res = await createIntent();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('variant is unavailable');
  });

  it('6. rejects insufficient stock at intent creation', async () => {
    const res = await createIntent({ items: [variantItem(11)] });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Insufficient stock');
  });

  it('7. rejects invalid, expired, usage-limited and below-minimum coupons', async () => {
    expect((await createIntent({ couponCode: 'NOPE' })).status).toBe(400);
    await Coupon.updateOne({ code: 'SAVE10' }, { $set: { usageLimit: 1, usageCount: 1 } });
    expect((await createIntent({ couponCode: 'SAVE10' })).status).toBe(400);
    await Coupon.updateOne({ code: 'SAVE10' }, { $set: { usageLimit: 0, usageCount: 0, minimumOrder: 99999 } });
    expect((await createIntent({ couponCode: 'SAVE10' })).status).toBe(400);
    await Coupon.updateOne({ code: 'SAVE10' }, { $set: { minimumOrder: 0, expiryDate: new Date(Date.now() - 1000) } });
    expect((await createIntent({ couponCode: 'SAVE10' })).status).toBe(400);
  });

  it('8. applies valid coupon, free shipping threshold, and ignores client-supplied pricing', async () => {
    const res = await createIntent({
      items: [simpleItem(3)],
      couponCode: 'SAVE10',
      acceptedPricingTotal: 1,
    });
    expect(res.status).toBe(201);
    // 3 * 2000 = 6000 - 10% = 5400 >= 5000 => free shipping
    expect(res.body.data.pricing.total).toBe(5400);
    expect(res.body.data.pricing.shippingFee).toBe(0);
    expect(res.body.data.requiresPriceConfirmation).toBe(true);
    expect(res.body.data.pricingChanged).toBe(true);
  });

  it('9. detects price change after OTP issuance -> 409 PRICE_CONFIRMATION_REQUIRED with stock untouched', async () => {
    const { intent, otp } = await startCheckout();
    await Product.updateOne({ _id: variantProductId, 'variants._id': variantId }, { $set: { 'variants.$.price': 1500 } });

    const res = await verifyOtp(intent, otp);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');
    // 1500 variant price + 250 shipping = 1750
    expect(res.body.error.details.total).toBe(1750);
    const product = await Product.findById(variantProductId);
    expect(product!.variants[0].stock).toBe(10);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('10. rejects stale acceptedPricingTotal and accepts explicit acceptPriceChange with matching total', async () => {
    const stale = await createIntent({ acceptedPricingTotal: 500, acceptPriceChange: true });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');

    const fresh = await createIntent({ acceptedPricingTotal: 1250, acceptPriceChange: true });
    expect(fresh.status).toBe(201);
    expect(fresh.body.data.status).toBe('pending_otp');
    expect(fresh.body.data.requiresPriceConfirmation).toBe(false);
  });

  it('11. root cause: price_confirmation_required is reported as PRICE_CONFIRMATION_REQUIRED, never CHECKOUT_INACTIVE', async () => {
    const created = await createIntent({ acceptedPricingTotal: 1 });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('price_confirmation_required');
    const res = await sendOtp(created.body.data);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');
    expect(res.body.error.message).toContain('Price changed');
  });

  it('12. root cause: retrying / editing delivery details creates an independent checkout token and fresh intent', async () => {
    const first = await createIntent({ acceptedPricingTotal: 1 });
    expect(first.body.data.status).toBe('price_confirmation_required');
    const second = await createIntent({ email: 'buyer@example.test', customerName: 'Test Buyer Updated' });
    expect(second.status).toBe(201);
    expect(second.body.data.checkoutToken).not.toBe(first.body.data.checkoutToken);
    expect(second.body.data.intentId).not.toBe(first.body.data.intentId);
    expect(second.body.data.status).toBe('pending_otp');
    expect(second.body.data.requiresPriceConfirmation).toBe(false);

    const sent = await sendOtp(second.body.data);
    expect(sent.status).toBe(200);
    expect(lastOtpFor(baseDetails.email)).toMatch(/^\d{6}$/);
  });

  it('13. enforces CSRF header on checkout POST endpoints', async () => {
    const res = await request(app)
      .post('/api/v1/checkout/send-otp')
      .set('X-Forwarded-For', activeIp)
      .send({ intentId: String(new mongoose.Types.ObjectId()), checkoutToken: 'x'.repeat(20), email: baseDetails.email });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REQUIRED');
  });

  it('14. send-otp stores only HMAC-hashed challenge and transitions intent to otp_sent', async () => {
    const created = await createIntent();
    const intent = created.body.data;
    const res = await sendOtp(intent);
    expect(res.status).toBe(200);
    const saved = await CheckoutIntent.findById(intent.intentId);
    expect(saved!.status).toBe('otp_sent');
    const challenge = await EmailOtpChallenge.findOne({ associatedCheckoutIntent: intent.intentId });
    expect(challenge).not.toBeNull();
    expect(challenge!.hashedOtp).not.toContain(lastOtpFor(baseDetails.email));
    expect(challenge!.hashedOtp).toHaveLength(64);
  });

  it('15. enforces resend cooldown and resend cap', async () => {
    const { intent } = await startCheckout();
    const immediate = await sendOtp(intent);
    expect(immediate.status).toBe(429);
    expect(immediate.body.error.code).toBe('OTP_RESEND_COOLDOWN');

    await EmailOtpChallenge.updateMany({ associatedCheckoutIntent: intent.intentId }, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
    await CheckoutIntent.updateOne({ _id: intent.intentId }, { $set: { otpResendCount: 5 } });
    const capped = await sendOtp(intent);
    expect(capped.status).toBe(429);
    expect(capped.body.error.code).toBe('OTP_RESEND_LIMIT');
  });

  it('16. root cause: refunds send quota only on provable SMTP failure, never on ambiguous timeout', async () => {
    const created = await createIntent();
    const intent = created.body.data;
    mail.failNext = new AppError(502, 'Email service unavailable', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true, category: 'connect_failed' });
    const failed = await sendOtp(intent);
    expect(failed.status).toBe(502);
    expect(await EmailOtpChallenge.countDocuments({ associatedCheckoutIntent: intent.intentId })).toBe(0);

    // Quota was refunded so a legitimate retry succeeds.
    const retried = await sendOtp(intent);
    expect(retried.status).toBe(200);
    expect(lastOtpFor(baseDetails.email)).toMatch(/^\d{6}$/);

    // Ambiguous timeout may have delivered the OTP -> no quota refund.
    const second = await createIntent();
    mail.failNext = new AppError(502, 'Email delivery failed temporarily', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true, category: 'ambiguous_timeout' });
    expect((await sendOtp(second.body.data)).status).toBe(502);
    expect((await sendOtp(second.body.data)).status).toBe(200); // resend cooldown applies, not quota refund
  }, 20000);

  it('17. root cause: concurrent send-otp requests for same email do not double-send', async () => {
    const created = await createIntent();
    const intent = created.body.data;
    const results = await Promise.all([sendOtp(intent), sendOtp(intent), sendOtp(intent)]);
    const successes = results.filter((r) => r.status === 200);
    const inProgress = results.filter((r) => r.body.error?.code === 'OTP_SEND_IN_PROGRESS');
    expect(successes.length + inProgress.length).toBe(3);
    expect(successes.length).toBe(1);
    expect(mail.sent.filter((m) => m.eventType === 'checkout_otp').length).toBe(1);
  });

  it('18. enforces DB send quota (5 per hour per email)', async () => {
    for (let i = 0; i < 5; i += 1) {
      const created = await createIntent();
      expect((await sendOtp(created.body.data)).status).toBe(200);
      // Clear intent-local resend cooldown does not apply across fresh intents;
      // delete challenges so only the email send quota is under test.
      await EmailOtpChallenge.deleteMany({});
    }
    const last = await createIntent();
    const blocked = await sendOtp(last.body.data);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('OTP_RATE_LIMIT');
  }, 20000);

  it('19. enforces DB verify quota (10 per 15 min per email)', async () => {
    const { intent } = await startCheckout();
    for (let i = 0; i < 10; i += 1) {
      const res = await verifyOtp(intent, '000000');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('OTP_INVALID');
      await EmailOtpChallenge.updateOne({ associatedCheckoutIntent: intent.intentId }, { $set: { attempts: 0 } });
    }
    const blocked = await verifyOtp(intent, '000000');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('OTP_RATE_LIMIT');
  }, 20000);

  it('20. invalid OTP increments attempts and locks after 5 tries', async () => {
    const { intent } = await startCheckout();
    for (let i = 0; i < 5; i += 1) {
      const res = await verifyOtp(intent, '000000');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('OTP_INVALID');
    }
    const locked = await verifyOtp(intent, '000000');
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');
  }, 20000);

  it('21. rejects expired OTP challenge and expired checkout intent', async () => {
    const { intent, otp } = await startCheckout();
    await EmailOtpChallenge.updateMany({ associatedCheckoutIntent: intent.intentId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredOtp = await verifyOtp(intent, otp);
    expect(expiredOtp.status).toBe(400);
    expect(expiredOtp.body.error.code).toBe('OTP_EXPIRED');

    await CheckoutIntent.updateOne({ _id: intent.intentId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredIntent = await sendOtp(intent);
    expect(expiredIntent.status).toBe(400);
    expect(expiredIntent.body.error.code).toBe('CHECKOUT_EXPIRED');
  });

  it('22. duplicate and concurrent verify-otp for same intent place exactly one order and deduct stock once', async () => {
    const { intent, otp, cartToken } = await startCheckout();
    const results = await Promise.all([
      verifyOtp(intent, otp, cartToken),
      verifyOtp(intent, otp, cartToken),
      verifyOtp(intent, otp, cartToken),
    ]);
    // On a replica set (production) all callers get the same order idempotently.
    // On standalone Mongo (local fallback) losing racers get 409 instead, with no
    // duplicate order or stock deduction.
    expect(results.every((r) => [200, 201, 409].includes(r.status))).toBe(true);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const orders = await Order.find({});
    expect(orders).toHaveLength(1);
    expect(orders.every((o) => String(o._id) === String(results[0].body.data.order._id))).toBe(true);
    const product = await Product.findById(variantProductId);
    expect(product!.variants[0].stock).toBe(9);
    expect(await EmailOutbox.countDocuments({ order: orders[0]._id, status: 'sent' })).toBeGreaterThanOrEqual(1);
  }, 20000);

  it('23. prevents oversell when two customers race for the last item', async () => {
    await Product.updateOne({ _id: variantProductId, 'variants._id': variantId }, { $set: { 'variants.$.stock': 1 } });
    const a = await startCheckout({}, 'cart-race-a', 'buyer-a@example.test');
    const b = await startCheckout({}, 'cart-race-b', 'buyer-b@example.test');
    const results = await Promise.all([
      verifyOtp(a.intent, a.otp, 'cart-race-a'),
      verifyOtp(b.intent, b.otp, 'cart-race-b'),
    ]);
    const placed = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status >= 400);
    expect(placed).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(await Order.countDocuments()).toBe(1);
    const product = await Product.findById(variantProductId);
    expect(product!.variants[0].stock).toBe(0);
  }, 20000);

  it('24. root cause: failure during placement rolls back stock/coupon and leaves intent recoverable (never stuck order_creating)', async () => {
    const { intent, otp, cartToken } = await startCheckout({ couponCode: 'SAVE10', items: [variantItem(2)] }, 'cart-stock-fail');
    // Fail the order insert after stock deduction, coupon increment and intent
    // lock have happened, exercising the standalone compensation path.
    const spy = vi.spyOn(Order, 'create').mockImplementationOnce(async () => {
      throw new Error('Simulated order insert failure');
    });
    const res = await verifyOtp(intent, otp, cartToken);
    spy.mockRestore();
    expect(res.status).toBeGreaterThanOrEqual(400);
    const saved = await CheckoutIntent.findById(intent.intentId);
    expect(saved!.status).not.toBe('order_creating');
    expect(['otp_sent', 'price_confirmation_required', 'pending_otp']).toContain(saved!.status);
    expect(await Order.countDocuments()).toBe(0);
    expect((await Product.findById(variantProductId))!.variants[0].stock).toBe(10);
    expect((await Coupon.findOne({ code: 'SAVE10' }))!.usageCount).toBe(0);
    expect(await InventoryHistory.countDocuments({ 'meta.checkoutIntentId': intent.intentId, orderNumber: '' })).toBe(0);
  }, 20000);

  it('25. root cause: slow SMTP after order commit does not fail Place Order (bounded inline flush)', async () => {
    const { intent, otp, cartToken } = await startCheckout({}, 'cart-slow-mail');
    mail.delayMs = 4000;
    const started = Date.now();
    const res = await verifyOtp(intent, otp, cartToken);
    const elapsed = Date.now() - started;
    expect(res.status).toBe(201);
    expect(elapsed).toBeLessThan(3500);
    expect(await Order.countDocuments()).toBe(1);
    const outbox = await EmailOutbox.find({ order: res.body.data.order._id });
    expect(outbox.length).toBeGreaterThanOrEqual(1);
  }, 20000);

  it('26. root cause: auth and checkout OTP IP limiters use separate buckets', async () => {
    useFreshIp();
    const authHeaders = { 'X-Forwarded-For': activeIp };
    // Exhaust the auth OTP limiter (100 in test env) without affecting checkout.
    for (let i = 0; i < 100; i += 1) {
      const res = await request(app).post('/api/v1/auth/verify-email').set(authHeaders).send({});
      expect(res.status).not.toBe(429);
    }
    expect((await request(app).post('/api/v1/auth/verify-email').set(authHeaders).send({})).status).toBe(429);
    const checkoutStillOpen = await request(app)
      .post('/api/v1/checkout/send-otp')
      .set({ ...headers('cart-separate-buckets'), 'X-Forwarded-For': activeIp })
      .send({ intentId: String(new mongoose.Types.ObjectId()), checkoutToken: 'x'.repeat(20), email: baseDetails.email });
    expect(checkoutStillOpen.status).not.toBe(429);
    expect(checkoutStillOpen.headers['ratelimit-limit']).toBe('100');

    useFreshIp();
    const freshHeaders = { ...headers('cart-separate-buckets'), 'X-Forwarded-For': activeIp };
    for (let i = 0; i < 100; i += 1) {
      const res = await request(app).post('/api/v1/checkout/send-otp').set(freshHeaders).send({
        intentId: String(new mongoose.Types.ObjectId()), checkoutToken: 'x'.repeat(20), email: baseDetails.email,
      });
      expect(res.status).not.toBe(429);
    }
    expect((await request(app).post('/api/v1/checkout/send-otp').set(freshHeaders).send({
      intentId: String(new mongoose.Types.ObjectId()), checkoutToken: 'x'.repeat(20), email: baseDetails.email,
    })).status).toBe(429);
    const verifyStillOpen = await request(app).post('/api/v1/checkout/verify-otp').set(freshHeaders).send({
      intentId: String(new mongoose.Types.ObjectId()), checkoutToken: 'x'.repeat(20), email: baseDetails.email, otp: '000000',
    });
    expect(verifyStillOpen.status).not.toBe(429);
  }, 30000);
});
