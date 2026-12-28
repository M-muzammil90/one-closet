import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findOneAndUpdate: vi.fn(),
  updateOne: vi.fn(),
  updateMany: vi.fn(),
  create: vi.fn(),
  findById: vi.fn(),
  sendOrderConfirmationEmail: vi.fn(),
  sendAdminNewOrderEmail: vi.fn(),
  sendOrderStatusEmail: vi.fn(),
  sendPaymentConfirmationEmail: vi.fn(),
}));

vi.mock('../src/models/EmailOutbox.js', () => ({ EmailOutbox: { findOneAndUpdate: mocks.findOneAndUpdate, updateOne: mocks.updateOne, updateMany: mocks.updateMany, create: mocks.create } }));
vi.mock('../src/models/Order.js', () => ({ Order: { findById: mocks.findById } }));
vi.mock('../src/services/email.service.js', () => ({
  sendOrderConfirmationEmail: mocks.sendOrderConfirmationEmail,
  sendAdminNewOrderEmail: mocks.sendAdminNewOrderEmail,
  sendOrderStatusEmail: mocks.sendOrderStatusEmail,
  sendPaymentConfirmationEmail: mocks.sendPaymentConfirmationEmail,
}));

import { enqueueOrderCreated, processEmailOutboxBatch, processEmailOutboxEvent } from '../src/services/emailOutbox.service.js';

describe('email outbox worker', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.updateOne.mockResolvedValue({ modifiedCount: 1 });
    mocks.updateMany.mockResolvedValue({ modifiedCount: 0 });
  });

  it('claims an order email, sends it with its stable event key, and records provider acceptance', async () => {
    const item = { _id: 'outbox-1', order: 'order-1', kind: 'customer_confirmation', recipient: 'customer@example.test', eventKey: 'order:order-1:customer_confirmation', attempts: 1 };
    mocks.findOneAndUpdate.mockResolvedValueOnce(item).mockResolvedValueOnce(null);
    mocks.findById.mockResolvedValue({
      _id: 'order-1', orderNumber: 'MZV-2026-123456', customerName: 'Customer', email: 'customer@example.test', phone: '03001234567',
      shippingAddress: { line1: 'A Street', city: 'Lahore' }, items: [], subtotal: 100, discount: 0, shippingFee: 0, total: 100,
      paymentMethod: 'cod', paymentStatus: 'pending', orderStatus: 'order_placed', createdAt: new Date(),
    });

    await expect(processEmailOutboxBatch(1)).resolves.toEqual({ acceptedByProvider: 1, retried: 0, permanentlyFailed: 0 });
    expect(mocks.sendOrderConfirmationEmail).toHaveBeenCalledWith(expect.objectContaining({ orderNumber: 'MZV-2026-123456' }), item.eventKey);
    expect(mocks.updateOne).toHaveBeenCalledWith({ _id: item._id, status: 'processing' }, expect.objectContaining({ $set: expect.objectContaining({ status: 'sent', sentAt: expect.any(Date) }) }));
  });

  it('returns stable confirmation event keys for post-commit delivery', async () => {
    mocks.create.mockResolvedValue([]);
    const eventKeys = await enqueueOrderCreated({ _id: 'order-6', email: 'customer@example.test' });
    expect(eventKeys).toEqual(['order:order-6:customer_confirmation']);
    expect(mocks.create).toHaveBeenCalledWith([expect.objectContaining({
      eventKey: 'order:order-6:customer_confirmation',
      kind: 'customer_confirmation',
    })], {});
  });

  it('schedules temporary delivery failures with bounded retry state', async () => {
    const item = { _id: 'outbox-2', order: 'order-2', kind: 'customer_confirmation', recipient: 'customer@example.test', eventKey: 'order:order-2:customer_confirmation', attempts: 1 };
    mocks.findOneAndUpdate.mockResolvedValueOnce(item).mockResolvedValueOnce(null);
    mocks.findById.mockResolvedValue({ orderNumber: 'MZV-2026-123457' });
    mocks.sendOrderConfirmationEmail.mockRejectedValue(Object.assign(new Error('provider timeout'), { code: 'EMAIL_DELIVERY_RETRYABLE' }));

    await expect(processEmailOutboxBatch(1)).resolves.toEqual({ acceptedByProvider: 0, retried: 1, permanentlyFailed: 0 });
    expect(mocks.updateOne).toHaveBeenCalledWith({ _id: item._id, status: 'processing' }, expect.objectContaining({ $set: expect.objectContaining({ status: 'pending', lastErrorCode: 'EMAIL_DELIVERY_RETRYABLE', availableAt: expect.any(Date) }) }));
  });

  it('marks permanent provider failures failed without persisting the error text', async () => {
    const item = { _id: 'outbox-3', order: 'order-3', kind: 'customer_confirmation', recipient: 'customer@example.test', eventKey: 'order:order-3:customer_confirmation', attempts: 1 };
    mocks.findOneAndUpdate.mockResolvedValueOnce(item).mockResolvedValueOnce(null);
    mocks.findById.mockResolvedValue({ orderNumber: 'MZV-2026-123458' });
    mocks.sendOrderConfirmationEmail.mockRejectedValue(Object.assign(new Error('sensitive provider response'), { code: 'EMAIL_DELIVERY_PERMANENT' }));

    await expect(processEmailOutboxBatch(1)).resolves.toEqual({ acceptedByProvider: 0, retried: 0, permanentlyFailed: 1 });
    expect(mocks.updateOne).toHaveBeenCalledWith({ _id: item._id, status: 'processing' }, expect.objectContaining({ $set: expect.objectContaining({ status: 'failed', lastErrorCode: 'EMAIL_DELIVERY_PERMANENT' }) }));
    expect(JSON.stringify(mocks.updateOne.mock.calls)).not.toContain('sensitive provider response');
  });

  it('marks an exhausted stale processing item failed instead of stranding it', async () => {
    mocks.findOneAndUpdate.mockResolvedValue(null);
    await expect(processEmailOutboxBatch(1)).resolves.toEqual({ acceptedByProvider: 0, retried: 0, permanentlyFailed: 0 });
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'processing', attempts: { $gte: 6 } }),
      { $set: { status: 'failed', lockedUntil: null, lastErrorCode: 'EMAIL_RETRY_LIMIT' } }
    );
  });

  it('immediately processes a specific newly queued status event', async () => {
    const item = { _id: 'status-1', order: 'order-4', kind: 'order_status', eventKey: 'order:order-4:status:3', attempts: 1, statusSnapshot: 'shipped' };
    mocks.findOneAndUpdate.mockResolvedValueOnce(item);
    mocks.findById.mockResolvedValue({
      orderNumber: 'MZV-2026-123459', customerName: 'Customer', email: 'customer@example.test',
      shippingAddress: { line1: 'A Street', city: 'Lahore' }, items: [], subtotal: 100, discount: 0,
      shippingFee: 0, total: 100, paymentMethod: 'cod', paymentStatus: 'pending', orderStatus: 'shipped',
    });

    await expect(processEmailOutboxEvent(item.eventKey)).resolves.toBe(true);
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ eventKey: item.eventKey, status: 'pending', attempts: { $lt: 6 } }),
      expect.objectContaining({ $inc: { attempts: 1 } }),
      { new: true }
    );
    expect(mocks.sendOrderStatusEmail).toHaveBeenCalledWith(expect.objectContaining({ orderStatus: 'shipped' }), item.eventKey);
  });

  it('delivers payment confirmation through the idempotent outbox', async () => {
    const item = { _id: 'payment-1', order: 'order-5', kind: 'payment_confirmation', eventKey: 'order:order-5:payment-confirmed', attempts: 1 };
    mocks.findOneAndUpdate.mockResolvedValueOnce(item);
    mocks.findById.mockResolvedValue({
      orderNumber: 'MZV-2026-123460', customerName: 'Customer', email: 'customer@example.test',
      shippingAddress: { line1: 'A Street', city: 'Lahore' }, items: [], subtotal: 100, discount: 0,
      shippingFee: 0, total: 100, paymentMethod: 'cod', paymentStatus: 'paid', orderStatus: 'delivered',
    });

    await expect(processEmailOutboxEvent(item.eventKey)).resolves.toBe(true);
    expect(mocks.sendPaymentConfirmationEmail).toHaveBeenCalledWith(expect.objectContaining({ paymentStatus: 'paid' }), item.eventKey);
  });

  it('marks invalid recipient/message validation errors failed immediately instead of retrying', async () => {
    for (const code of ['EMAIL_INVALID_RECIPIENT', 'EMAIL_INVALID_MESSAGE', 'EMAIL_NOT_CONFIGURED']) {
      mocks.findOneAndUpdate.mockReset();
      mocks.updateOne.mockClear();
      mocks.sendOrderConfirmationEmail.mockReset();
      const item = { _id: `outbox-${code}`, order: 'order-7', kind: 'customer_confirmation', recipient: 'bad', eventKey: `order:order-7:${code}`, attempts: 1 };
      mocks.findOneAndUpdate.mockResolvedValueOnce(item).mockResolvedValueOnce(null);
      mocks.findById.mockResolvedValue({ orderNumber: 'MZV-2026-123461' });
      mocks.sendOrderConfirmationEmail.mockRejectedValueOnce(Object.assign(new Error('sensitive local detail'), { code }));

      await expect(processEmailOutboxBatch(1)).resolves.toEqual({ acceptedByProvider: 0, retried: 0, permanentlyFailed: 1 });
      expect(mocks.updateOne).toHaveBeenCalledWith({ _id: item._id, status: 'processing' }, expect.objectContaining({ $set: expect.objectContaining({ status: 'failed', lastErrorCode: code }) }));
      expect(JSON.stringify(mocks.updateOne.mock.calls)).not.toContain('sensitive local detail');
    }
  });
});
