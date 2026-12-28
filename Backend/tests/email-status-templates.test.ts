import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadEmailWithEnv(overrides: Record<string, string>) {
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
  vi.resetModules();
  return import('../src/services/email.service.js');
}

vi.mock('../src/config/mailer.js', () => ({
  sendMail: vi.fn(async (message) => message),
}));

import {
  sendOrderConfirmationEmail,
  sendOrderStatusEmail,
  sendPasswordResetEmail,
  type OrderEmailData,
} from '../src/services/email.service.js';
import { BRAND_LOGO_WHITE_URL, OFFICIAL_SITE_URL, brandName } from '../src/templates/email.js';

const baseOrder: OrderEmailData = {
  orderNumber: 'MZV-2026-987654',
  customerName: 'Amina Khan',
  email: 'customer@example.test',
  phone: '03001234567',
  shippingAddress: { line1: 'House 12, Street 4', city: 'Lahore', country: 'Pakistan' },
  items: [{ title: 'Linen Shirt', color: 'Ivory', size: 'M', quantity: 1, unitPrice: 5000, lineTotal: 5000 }],
  subtotal: 5000,
  discount: 0,
  shippingFee: 250,
  total: 5250,
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  orderStatus: 'confirmed',
  createdAt: new Date('2026-12-28T00:00:00Z'),
};

const KNOWN_STATUSES = [
  'order_placed',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'rejected',
] as const;

function expectBrandedDesign(html: string, text: string) {
  expect(html).toContain(BRAND_LOGO_WHITE_URL);
  expect(html).toContain('alt="ZAVRENO"');
  expect(html).toContain(OFFICIAL_SITE_URL);
  expect(html).toContain('© ');
  expect(html).toContain('@media only screen and (max-width: 620px)');
  expect(html).toContain('<!--[if mso]>');
  expect(html).toContain('role="presentation"');
  expect(html).not.toMatch(/<script|onclick=|onerror=|javascript:/i);
  expect(html).not.toContain('ZAVRÉNO');
  expect(html.toLowerCase()).not.toContain('unsubscribe');
  expect(text).toContain(OFFICIAL_SITE_URL);
  expect(text).toContain('ZAVRENO');
  expect(text.toLowerCase()).not.toContain('unsubscribe');
  expect(text).not.toMatch(/<[a-z][^>]*>/i);
}

describe('status-specific order email copy and safety', () => {
  it('brandName is ZAVRENO independently of EMAIL_FROM_NAME', () => {
    expect(brandName()).toBe('ZAVRENO');
  });

  it('produces distinct subjects, specific guidance, HTML and plain text for every order status', async () => {
    const subjects = new Set<string>();
    for (const status of KNOWN_STATUSES) {
      const result = await sendOrderStatusEmail({ ...baseOrder, orderStatus: status });
      expect(result.subject).toContain(baseOrder.orderNumber);
      expect(result.subject).not.toContain('ZAVRÉNO');
      expect(result.subject).not.toContain('ZAVRENO Support');
      expect(result.html).toContain(baseOrder.orderNumber);
      expect(result.text).toContain(baseOrder.orderNumber);
      expect(result.text).toContain('Current status:');
      expect(result.html).toContain('mailto:zavrenosupport@gmail.com');
      expect(result.text).toContain('Support: zavrenosupport@gmail.com');
      expectBrandedDesign(result.html, result.text);
      subjects.add(result.subject);
    }
    expect(subjects.size).toBe(KNOWN_STATUSES.length);

    const fallback = await sendOrderStatusEmail({ ...baseOrder, orderStatus: 'custom_future_status' });
    expect(fallback.subject).toBe(`ZAVRENO order update ${baseOrder.orderNumber}`);
    expect(fallback.text).toContain('custom future status');
    expectBrandedDesign(fallback.html, fallback.text);
  });

  it('renders COD guidance on out_for_delivery and never promises automatic refunds on cancel/reject', async () => {
    const outForDelivery = await sendOrderStatusEmail({ ...baseOrder, orderStatus: 'out_for_delivery', paymentMethod: 'cod', paymentStatus: 'pending' });
    expect(outForDelivery.text).toContain('cash on delivery');
    expect(outForDelivery.html).toContain('cash on delivery');

    for (const status of ['cancelled', 'rejected']) {
      const result = await sendOrderStatusEmail({
        ...baseOrder,
        orderStatus: status,
        trackingNumber: 'TRACK-SHOULD-NOT-CTA',
        courierName: 'M&P',
      });
      expect(result.html).not.toContain('Track your order');
      expect(result.text).not.toContain('Track your order');
      expect(result.html).not.toContain('TRACK-SHOULD-NOT-CTA');
      expect(result.html).not.toMatch(/refund/i);
      expect(result.text).not.toMatch(/refund/i);
      expect(result.html).toContain('mailto:zavrenosupport@gmail.com');
    }
  });

  it('includes real tracking details only when present and always links to a valid track-order URL', async () => {
    const fresh = await loadEmailWithEnv({ APP_BASE_URL: '', FRONTEND_URL: '' });
    const withoutAppBaseUrl = await fresh.sendOrderStatusEmail({ ...baseOrder, orderStatus: 'shipped' });
    expect(withoutAppBaseUrl.html).toContain('https://www.zavrenowears.com/track-order');
    expect(withoutAppBaseUrl.html).toContain('Track your order');
    expect(withoutAppBaseUrl.html).not.toContain('Tracking number');
    expect(withoutAppBaseUrl.text).not.toContain('Tracking number');

    const withTracking = await fresh.sendOrderStatusEmail({
      ...baseOrder,
      orderStatus: 'shipped',
      courierName: 'Leopards <Courier>',
      trackingNumber: 'LP-12345',
    });
    expect(withTracking.html).toContain('LP-12345');
    expect(withTracking.html).toContain('Leopards &lt;Courier&gt;');
    expect(withTracking.html).toContain('https://www.zavrenowears.com/track-order');
    expect(withTracking.text).toContain('Courier: Leopards <Courier>');
    expect(withTracking.text).toContain('Track your order: https://www.zavrenowears.com/track-order');
  });

  it('escapes customer-controlled name and order fields in status HTML and escapes text-safe URLs', async () => {
    const hostile = await sendOrderStatusEmail({
      ...baseOrder,
      customerName: 'Amina <script>alert(1)</script>',
      orderStatus: 'confirmed',
    });
    expect(hostile.html).not.toContain('<script>');
    expect(hostile.html).toContain('Amina &lt;script&gt;alert(1)&lt;/script&gt;');

    const unsafeReset = await sendPasswordResetEmail('customer@example.test', 'Amina', 'javascript:alert(1)');
    expect(unsafeReset.html).not.toContain('javascript:');
    expect(unsafeReset.text).not.toContain('javascript:');
  });

  it('distinguishes order_placed vs confirmed order confirmation emails without inventing data', async () => {
    const placed = await sendOrderConfirmationEmail({ ...baseOrder, orderStatus: 'order_placed' });
    expect(placed.subject).toBe(`ZAVRENO order received ${baseOrder.orderNumber}`);
    expect(placed.html).toContain('We have received your order');
    expect(placed.html).toContain('awaiting confirmation');
    expect(placed.html).not.toContain('Tracking number');
    expect(placed.text).toContain('Linen Shirt (Ivory / M) x1');
    expectBrandedDesign(placed.html, placed.text);

    const confirmed = await sendOrderConfirmationEmail({ ...baseOrder, orderStatus: 'confirmed' });
    expect(confirmed.subject).toBe(`ZAVRENO order confirmation ${baseOrder.orderNumber}`);
    expect(confirmed.html).toContain('Your order is confirmed');
    expectBrandedDesign(confirmed.html, confirmed.text);
  });

  it('computes support email from SUPPORT_EMAIL then EMAIL_REPLY_TO then Gmail fallback', async () => {
    const supportOverride = await loadEmailWithEnv({ SUPPORT_EMAIL: 'care@example.test', EMAIL_REPLY_TO: 'reply@example.test' });
    expect((await supportOverride.sendOrderStatusEmail(baseOrder)).html).toContain('mailto:care@example.test');

    const replyFallback = await loadEmailWithEnv({ SUPPORT_EMAIL: '', EMAIL_REPLY_TO: 'reply@example.test' });
    expect((await replyFallback.sendOrderStatusEmail(baseOrder)).html).toContain('mailto:reply@example.test');

    const gmailFallback = await loadEmailWithEnv({ SUPPORT_EMAIL: '', EMAIL_REPLY_TO: '' });
    expect((await gmailFallback.sendOrderStatusEmail(baseOrder)).html).toContain('mailto:zavrenosupport@gmail.com');
  });
});
