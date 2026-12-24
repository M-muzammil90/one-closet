import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  userFind: vi.fn(),
  userCountDocuments: vi.fn(),
  orderAggregate: vi.fn(),
}));

vi.mock('../src/models/User.js', () => ({
  User: {
    collection: { name: 'users' },
    find: mocks.userFind,
    countDocuments: mocks.userCountDocuments,
  },
}));
vi.mock('../src/models/Order.js', () => ({ Order: { aggregate: mocks.orderAggregate } }));
vi.mock('../src/models/Product.js', () => ({ Product: {} }));
vi.mock('../src/models/InventoryHistory.js', () => ({ InventoryHistory: {} }));
vi.mock('../src/services/emailOutbox.service.js', () => ({ enqueueOrderStatus: vi.fn(), processEmailOutboxEvent: vi.fn() }));

import { adminCustomers, adminDeleteCustomer } from '../src/services/order.service.js';

describe('admin customer database listing', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const registered = [
      {
        _id: 'registered-1', name: 'Registered Customer', email: 'member@example.test', normalizedEmail: 'member@example.test', role: 'customer',
        createdAt: new Date('2026-01-01T00:00:00Z'), toObject() { return { ...this, passwordHash: 'never-return-this' }; },
      },
      {
        _id: 'admin-1', name: 'Existing Admin', email: 'admin@example.test', normalizedEmail: 'admin@example.test', role: 'admin',
        createdAt: new Date('2025-12-01T00:00:00Z'), toObject() { return { ...this, passwordHash: 'never-return-this' }; },
      },
    ];
    mocks.userFind.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue(registered),
    });
    mocks.userCountDocuments.mockResolvedValue(2);
    mocks.orderAggregate.mockImplementation((pipeline: any[]) => {
      if (pipeline.some((stage) => Array.isArray(stage.$match?.email?.$in))) {
        return Promise.resolve([
          { _id: 'member@example.test', orders: 2, spend: 4000, lastOrderAt: new Date() },
          { _id: 'admin@example.test', orders: 1, spend: 1000, lastOrderAt: new Date() },
        ]);
      }
      return Promise.resolve([]);
    });
  });

  it('lists every registered user role from the database and excludes password hashes', async () => {
    const result = await adminCustomers({});
    expect(result.total).toBe(2);
    expect(result.items.map((item: any) => item.role)).toEqual(['customer', 'admin']);
    expect(result.items.map((item: any) => item.email)).toEqual(['member@example.test', 'admin@example.test']);
    expect(result.items[0]).toMatchObject({ stats: { orders: 2, spend: 4000 } });
    expect(result.items[1]).toMatchObject({ stats: { orders: 1, spend: 1000 } });
    expect(mocks.userFind).toHaveBeenCalledWith({});
    expect(JSON.stringify(result)).not.toContain('never-return-this');
  });

  it('rejects deleting the currently authenticated admin before starting database work', async () => {
    await expect(adminDeleteCustomer('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439011'))
      .rejects.toMatchObject({ statusCode: 400 });
  });
});
