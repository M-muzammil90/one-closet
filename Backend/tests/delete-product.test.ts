import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/models/Product.js', () => ({
  Product: { findById: vi.fn(), deleteOne: vi.fn() },
}));
vi.mock('../src/models/InventoryHistory.js', () => ({ InventoryHistory: {} }));
vi.mock('../src/models/Category.js', () => ({ Category: {} }));
vi.mock('../src/models/Cart.js', () => ({ Cart: { updateMany: vi.fn() } }));
vi.mock('../src/models/Wishlist.js', () => ({ Wishlist: { updateMany: vi.fn() } }));
vi.mock('../src/models/Collection.js', () => ({ Collection: { updateMany: vi.fn() } }));
vi.mock('../src/models/Review.js', () => ({ Review: { deleteMany: vi.fn() } }));
vi.mock('../src/models/Order.js', () => ({ Order: { updateMany: vi.fn() } }));
vi.mock('../src/models/CheckoutIntent.js', () => ({ CheckoutIntent: { findOne: vi.fn() } }));

import { Product } from '../src/models/Product.js';
import { Cart } from '../src/models/Cart.js';
import { Wishlist } from '../src/models/Wishlist.js';
import { Collection } from '../src/models/Collection.js';
import { Review } from '../src/models/Review.js';
import { Order } from '../src/models/Order.js';
import { CheckoutIntent } from '../src/models/CheckoutIntent.js';
import { deleteProduct } from '../src/services/product.service.js';

const productId = '507f1f77bcf86cd799439011';

describe('permanent product deletion', () => {
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<void>) => work()),
    endSession: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
    vi.mocked(Product.findById).mockReturnValue({
      session: vi.fn().mockResolvedValue({ _id: productId }),
    } as any);
    vi.mocked(CheckoutIntent.findOne).mockReturnValue({
      select: () => ({ session: vi.fn().mockResolvedValue(null) }),
    } as any);
    vi.mocked(Cart.updateMany).mockResolvedValue({} as any);
    vi.mocked(Wishlist.updateMany).mockResolvedValue({} as any);
    vi.mocked(Collection.updateMany).mockResolvedValue({} as any);
    vi.mocked(Review.deleteMany).mockResolvedValue({} as any);
    vi.mocked(Order.updateMany).mockResolvedValue({} as any);
    vi.mocked(Product.deleteOne).mockResolvedValue({ deletedCount: 1 } as any);
  });

  it('removes only the target product and safe references while retaining history', async () => {
    await expect(deleteProduct(productId)).resolves.toEqual({ deleted: true, id: productId });

    expect(Cart.updateMany).toHaveBeenCalledWith(
      { 'items.product': expect.any(mongoose.Types.ObjectId) },
      { $pull: { items: { product: expect.any(mongoose.Types.ObjectId) } } },
      { session }
    );
    expect(Wishlist.updateMany).toHaveBeenCalledOnce();
    expect(Collection.updateMany).toHaveBeenCalledOnce();
    expect(Review.deleteMany).toHaveBeenCalledOnce();
    expect(Order.updateMany).toHaveBeenCalledWith(
      { 'items.product': expect.any(mongoose.Types.ObjectId) },
      { $set: { 'items.$[item].product': null } },
      { session, arrayFilters: [{ 'item.product': expect.any(mongoose.Types.ObjectId) }] }
    );
    expect(Product.deleteOne).toHaveBeenCalledOnce();
  });

  it('rejects invalid ids before opening a transaction', async () => {
    await expect(deleteProduct('not-an-id')).rejects.toMatchObject({ statusCode: 400 });
    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  it('returns not found without changing related data', async () => {
    vi.mocked(Product.findById).mockReturnValue({
      session: vi.fn().mockResolvedValue(null),
    } as any);

    await expect(deleteProduct(productId)).rejects.toMatchObject({ statusCode: 404 });
    expect(Cart.updateMany).not.toHaveBeenCalled();
    expect(Product.deleteOne).not.toHaveBeenCalled();
  });

  it('blocks deletion while a live checkout references the product', async () => {
    vi.mocked(CheckoutIntent.findOne).mockReturnValue({
      select: () => ({ session: vi.fn().mockResolvedValue({ _id: 'active-checkout' }) }),
    } as any);

    await expect(deleteProduct(productId)).rejects.toMatchObject({ statusCode: 409 });
    expect(Cart.updateMany).not.toHaveBeenCalled();
    expect(Product.deleteOne).not.toHaveBeenCalled();
  });
});
