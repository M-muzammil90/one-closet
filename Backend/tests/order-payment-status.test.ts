import { afterEach, describe, expect, it, vi } from 'vitest';
import { Order } from '../src/models/Order.js';
import { adminConfirmPaymentReceived, adminUpdateOrderStatus } from '../src/services/order.service.js';

vi.mock('../src/services/emailOutbox.service.js', () => ({
  enqueueOrderStatus: vi.fn().mockResolvedValue('status-event'),
  enqueuePaymentConfirmation: vi.fn().mockResolvedValue('payment-event'),
  processEmailOutboxEvent: vi.fn().mockResolvedValue(true),
}));

describe('COD payment status', () => {
  afterEach(() => vi.restoreAllMocks());

  it('does not mark a COD order paid solely because delivery was marked complete', async () => {
    const order = {
      _id: '65f000000000000000000001',
      orderStatus: 'shipped',
      paymentStatus: 'pending',
      statusHistory: [],
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Order, 'findById').mockResolvedValue(order as any);

    const updated = await adminUpdateOrderStatus('65f000000000000000000001', 'delivered');

    expect(updated.paymentStatus).toBe('pending');
    expect(updated.orderStatus).toBe('delivered');
    expect(order.save).toHaveBeenCalledOnce();
  });

  it('marks COD as paid only after an explicit confirmation on a delivered order', async () => {
    const order = {
      _id: '65f000000000000000000002',
      orderStatus: 'delivered',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Order, 'findById').mockResolvedValue(order as any);

    const updated = await adminConfirmPaymentReceived('65f000000000000000000002');

    expect(updated.paymentStatus).toBe('paid');
    expect(order.save).toHaveBeenCalledOnce();
  });
});
