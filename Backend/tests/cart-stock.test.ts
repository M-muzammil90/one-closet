import { describe, expect, it } from 'vitest';
import { getAvailableStock } from '../src/services/cart.service.js';

describe('cart stock availability', () => {
  it('uses simple product inventory when a product has no variants', () => {
    expect(getAvailableStock({ inventoryStock: 4 })).toBe(4);
    expect(getAvailableStock({ inventoryStock: 0 })).toBe(0);
  });

  it('uses the selected variant stock when variants exist', () => {
    expect(getAvailableStock({ inventoryStock: 20 }, { stock: 3 })).toBe(3);
  });

  it('keeps products without modeled inventory unrestricted', () => {
    expect(getAvailableStock({})).toBe(Number.POSITIVE_INFINITY);
  });
});
