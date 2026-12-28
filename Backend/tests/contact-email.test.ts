import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const mocks = vi.hoisted(() => ({
  sendMail: vi.fn(),
  createContact: vi.fn(),
}));

vi.mock('../src/config/mailer.js', () => ({
  isMailConfigured: () => true,
  verifyMailer: vi.fn(async () => true),
  getTransporter: () => ({}),
  sendMail: mocks.sendMail,
}));

vi.mock('../src/models/ContactMessage.js', () => ({
  ContactMessage: {
    create: mocks.createContact,
    find: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  },
}));

vi.mock('../src/config/db.js', () => ({
  connectDb: vi.fn(async () => {}),
}));

import { app } from '../src/app.js';

describe('Contact form support notification', () => {
  beforeEach(() => {
    mocks.sendMail.mockReset();
    mocks.createContact.mockReset();
    mocks.createContact.mockResolvedValue({ _id: '65a000000000000000000001', name: 'Amina', email: 'amina@example.test' });
  });

  it('saves contact message and sends centralized support email', async () => {
    mocks.sendMail.mockResolvedValue({ accepted: true, provider: 'smtp', messageId: '<msg@zavrenowears.com>' });
    const res = await request(app).post('/api/v1/contact').send({
      name: 'Amina Khan',
      email: 'amina@example.test',
      subject: 'Sizing help',
      message: 'Could you confirm chest measurements for size M?',
    });
    expect(res.status).toBe(201);
    expect(mocks.createContact).toHaveBeenCalledTimes(1);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
    expect(mocks.sendMail.mock.calls[0][0]).toMatchObject({
      subject: expect.stringContaining('Sizing help'),
      eventType: 'contact_support',
      idempotencyKey: 'contact:65a000000000000000000001',
    });
  });

  it('still saves contact message when support email delivery fails', async () => {
    mocks.sendMail.mockRejectedValue(new Error('SMTP down'));
    const res = await request(app).post('/api/v1/contact').send({
      name: 'Amina Khan',
      email: 'amina@example.test',
      subject: 'Order help',
      message: 'Please check my order status.',
    });
    expect(res.status).toBe(201);
    expect(mocks.createContact).toHaveBeenCalledTimes(1);
  });

  it('rejects x-cart-token as a CSRF header on non-cart/checkout routes', async () => {
    const res = await request(app)
      .patch('/api/v1/auth/me')
      .set('x-cart-token', 'guest-cart-token-123')
      .send({ name: 'Test' });
    expect(res.status).toBe(403);
    expect(res.body?.error?.code).toBe('CSRF_REQUIRED');
  });
});
