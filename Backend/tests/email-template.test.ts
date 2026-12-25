import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/mailer.js', () => ({
  sendMail: vi.fn(async (message) => message),
}));

import {
  sendAdminNewOrderEmail,
  sendCheckoutOtpEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusEmail,
  sendPasswordResetConfirmation,
  sendPasswordResetEmail,
  sendPaymentConfirmationEmail,
  sendRegistrationOtpEmail,
  sendWelcomeEmail,
  type OrderEmailData,
} from '../src/services/email.service.js';
import { layout, otpEmail, simpleEmail, OFFICIAL_SITE_URL, BRAND_LOGO_WHITE_URL } from '../src/templates/email.js';

const order: OrderEmailData = {
  orderNumber: 'MZV-2026-123456',
  customerName: 'Amina <Customer>',
  email: 'customer@example.test',
  phone: '03001234567',
  shippingAddress: { line1: 'Street 1', city: 'Lahore', country: 'Pakistan' },
  items: [{ title: 'Linen Shirt', color: 'Ivory', size: 'M', quantity: 2, unitPrice: 5000, lineTotal: 10000 }],
  subtotal: 10000,
  discount: 500,
  shippingFee: 250,
  total: 9750,
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  orderStatus: 'order_placed',
  createdAt: new Date('2026-12-24T00:00:00Z'),
};

async function loadEmailServiceWithEnv(overrides: Record<string, string>) {
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
  vi.resetModules();
  return import('../src/services/email.service.js');
}

function expectEmailDesign(html: string, text?: string) {
  // Shared luxury ZAVRENO identity and email-client compatibility
  expect(html).toContain(BRAND_LOGO_WHITE_URL);
  expect(html).toContain('alt="ZAVRENO"');
  expect(html).toContain(OFFICIAL_SITE_URL);
  expect(html).toContain('© ');
  expect(html).toContain('@media only screen and (max-width: 620px)');
  expect(html).toContain('<!--[if mso]>');
  expect(html).toContain('role="presentation"');
  expect(html).not.toMatch(/<script|onclick=|onerror=|javascript:/i);
  if (text) {
    expect(text).toContain(OFFICIAL_SITE_URL);
    expect(text).toContain('ZAVRENO');
  }
}

describe('transactional order email templates', () => {
  it('renders escaped order data and a useful plain-text alternative', async () => {
    const result = await sendOrderConfirmationEmail(order);
    expect(result.html).toContain('Amina &lt;Customer&gt;');
    expect(result.html).not.toContain('Amina &amp;lt;Customer&amp;gt;');
    expect(result.html).toContain('Linen Shirt');
    expect(result.html).toContain('PKR 9,750.00');
    expect(result.html).toContain('Street 1');
    expect(result.text).toContain('Linen Shirt (Ivory / M) x2');
    expect(result.text).toContain('Shipping: PKR 250.00');
    expectEmailDesign(result.html, result.text);
  });

  it('includes only actual tracking information in status emails', async () => {
    const email = await loadEmailServiceWithEnv({ APP_BASE_URL: 'https://www.zavrenowears.com' });
    const result = await email.sendOrderStatusEmail({ ...order, orderStatus: 'shipped', courierName: 'Courier', trackingNumber: 'TRACK123' });
    expect(result.html).toContain('TRACK123');
    expect(result.text).toContain('Courier');
    expect(result.html).toContain('shipped');
    expect(result.html).toContain('Track your order');
    expectEmailDesign(result.html, result.text);

    const withoutTracking = await email.sendOrderStatusEmail({ ...order, orderStatus: 'processing' });
    expect(withoutTracking.html).not.toContain('Tracking number');
    expect(withoutTracking.text).not.toContain('Tracking:');
  });

  it('confirms only the verified payment amount in a branded email', async () => {
    const result = await sendPaymentConfirmationEmail({ ...order, paymentStatus: 'paid' });
    expect(result.subject).toContain('payment received');
    expect(result.html).toContain('PKR 9,750.00');
    expect(result.html).toContain('cod');
    expect(result.html).toContain(order.orderNumber);
    expect(result.text).toContain('payment of PKR 9,750.00');
    expect(result.text).toContain('Payment method: cod');
    expectEmailDesign(result.html, result.text);
  });
});

describe('ZAVRENO transactional email suite', () => {
  it('renders the registration OTP email with expiration and security notice', async () => {
    const result = await sendRegistrationOtpEmail('customer@example.test', 'Amina', '482913', 'register:1');
    expect(result.subject).toContain('Verify your');
    expect(result.html).toContain('482913');
    expect(result.html).toContain('Valid for 10 minutes');
    expect(result.html).toContain('Do not share this code');
    expect(result.html).toContain('ZAVRENO · Email verification');
    expect(result.text).toContain('482913');
    expectEmailDesign(result.html, result.text);
  });

  it('renders the checkout OTP email with its 5-minute expiry', async () => {
    const result = await sendCheckoutOtpEmail('customer@example.test', '193847', 'checkout:1');
    expect(result.html).toContain('193847');
    expect(result.html).toContain('Valid for 5 minutes');
    expect(result.html).toContain('placed automatically');
    expect(result.text).toContain('193847');
    expectEmailDesign(result.html, result.text);
  });

  it('renders the welcome email CTA after verification', async () => {
    const result = await sendWelcomeEmail('customer@example.test', 'Amina');
    expect(result.html).toContain('Welcome to');
    expect(result.html).toContain('verified successfully');
    expect(result.html).toContain('<a class="mz-btn"');
    expect(result.text).toContain('verified');
    expectEmailDesign(result.html, result.text);
  });

  it('renders the password reset button and expiry safely', async () => {
    const resetUrl = 'https://www.zavrenowears.com/reset-password?token=abc123';
    const result = await sendPasswordResetEmail('customer@example.test', 'Amina', resetUrl, 'reset:1');
    expect(result.html).toContain(`href="${resetUrl}"`);
    expect(result.html).toContain('Reset your password');
    expect(result.html).toContain('expires in 30 minutes');
    expect(result.text).toContain(resetUrl);
    expectEmailDesign(result.html, result.text);

    const malicious = await sendPasswordResetEmail('customer@example.test', 'Amina', 'javascript:alert(1)');
    expect(malicious.html).not.toContain('javascript:');
    expect(malicious.html).not.toContain('<a class="mz-btn"');
  });

  it('renders the password changed confirmation', async () => {
    const result = await sendPasswordResetConfirmation('customer@example.test', 'Amina');
    expect(result.html).toContain('Password changed');
    expect(result.html).toContain('If this was not you');
    expect(result.text).toContain('password was changed');
    expectEmailDesign(result.html, result.text);
  });

  it('renders order confirmation product images only from safe URLs and adds tracking when available', async () => {
    const email = await loadEmailServiceWithEnv({ APP_BASE_URL: 'https://www.zavrenowears.com' });
    const withImage = await email.sendOrderConfirmationEmail({
      ...order,
      items: [{ ...order.items[0], image: 'https://cdn.zavrenowears.com/linen-shirt.jpg' }],
      trackingNumber: 'TRACK987',
      courierName: 'Courier',
    });
    expect(withImage.html).toContain('src="https://cdn.zavrenowears.com/linen-shirt.jpg"');
    expect(withImage.html).toContain('alt="Linen Shirt"');
    expect(withImage.html).toContain('TRACK987');
    expect(withImage.html).toContain('Track your order');
    expectEmailDesign(withImage.html, withImage.text);

    const unsafeImage = await email.sendOrderConfirmationEmail({
      ...order,
      items: [{ ...order.items[0], image: 'javascript:alert(1)' }],
    });
    expect(unsafeImage.html).not.toContain('javascript:');
    expect(unsafeImage.html).not.toContain('<img class="mz-product-img"');
    expect(unsafeImage.html).not.toContain('Tracking number');
  });

  it('renders the admin order notification with customer details and dashboard link', async () => {
    const result = await sendAdminNewOrderEmail('ops@zavrenowears.com', order);
    expect(result.html).toContain('New order received');
    expect(result.html).toContain('Amina &lt;Customer&gt;');
    expect(result.html).toContain('03001234567');
    expect(result.html).toContain('PKR 9,750.00');
    expect(result.html).toContain('Open admin dashboard');
    expect(result.html).toContain('/admin/orders');
    expect(result.text).toContain('Admin dashboard:');
    expectEmailDesign(result.html, result.text);
  });

  it('keeps generic layout helpers on-brand and JavaScript-free', () => {
    const generic = layout('ZAVRENO notice', '<p>Transactional notice</p>', 'Preview');
    const otp = otpEmail({ title: 'Verify your email', intro: 'Enter the code', otp: '123456', minutes: 10 });
    const simple = simpleEmail('Account update', ['Your account settings were updated.']);
    for (const html of [generic, otp, simple]) {
      expectEmailDesign(html, '');
    }
    expect(otp).toContain('123456');
    expect(simple).toContain('Your account settings were updated.');
  });

  it('uses the configured support email in the footer', async () => {
    const fresh = await loadEmailServiceWithEnv({ SUPPORT_EMAIL: 'care@zavrenowears.com' });
    const result = await fresh.sendWelcomeEmail('customer@example.test', 'Amina');
    expect(result.html).toContain('mailto:care@zavrenowears.com');
    expect(result.text).toContain('Support: care@zavrenowears.com');
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
