import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/mailer.js', () => ({
  sendMail: vi.fn(async (message) => message),
}));

import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../src/services/email.service.js';

const order = {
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

describe('transactional order email templates', () => {
  it('renders escaped order data and a useful plain-text alternative', async () => {
    const result = await sendOrderConfirmationEmail(order);
    expect(result.html).toContain('Amina &lt;Customer&gt;');
    expect(result.html).toContain('Linen Shirt');
    expect(result.html).toContain('PKR 9,750.00');
    expect(result.html).toContain('Street 1');
    expect(result.text).toContain('Linen Shirt (Ivory / M) x2');
    expect(result.text).toContain('Shipping: PKR 250.00');
  });

  it('includes only actual tracking information in status emails', async () => {
    const result = await sendOrderStatusEmail({ ...order, orderStatus: 'shipped', courierName: 'Courier', trackingNumber: 'TRACK123' });
    expect(result.html).toContain('TRACK123');
    expect(result.text).toContain('Courier');
    expect(result.html).toContain('shipped');
  });
});
