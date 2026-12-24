import { describe, expect, it } from 'vitest';
import { normalizeVariants } from '../src/services/product.service.js';
import { computeProductPricing } from '../src/utils/pricing.js';

describe('product variant pricing', () => {
  it('allows a missing or null variant price to inherit product pricing', () => {
    const variants = normalizeVariants([
      { size: 'M', color: 'Obsidian', sku: 'MZV-P33-OBS-M', stock: 1 },
      { size: 'L', color: 'Obsidian', sku: 'MZV-P33-OBS-L', price: null, stock: 1 },
    ], [], 5000);

    expect(variants.map((variant) => variant.price)).toEqual([null, null]);
    expect(computeProductPricing({
      price: variants[0].price ?? 5000,
      discountActive: true,
      discountType: 'percentage',
      discountValue: 10,
    }).finalPrice).toBe(4500);
  });

  it('preserves an explicit variant price and validates its sale price', () => {
    const [variant] = normalizeVariants([{
      size: 'M',
      color: 'Obsidian',
      sku: 'MZV-P33-OBS-M',
      price: 6200,
      salePrice: 5500,
      stock: 1,
    }], [], 5000);

    expect(variant.price).toBe(6200);
    expect(variant.salePrice).toBe(5500);
    expect(computeProductPricing({
      price: variant.price!,
      salePrice: variant.salePrice,
      discountActive: true,
      discountType: 'percentage',
      discountValue: 10,
    }).finalPrice).toBe(5500);
  });

  it('keeps saved variant pricing when an update omits those fields', () => {
    const [variant] = normalizeVariants([{
      size: 'M', color: 'Obsidian', sku: 'MZV-P33-OBS-M', stock: 1,
    }], [{
      sku: 'MZV-P33-OBS-M', price: 6200, salePrice: 5500,
    }], 5000);

    expect(variant.price).toBe(6200);
    expect(variant.salePrice).toBe(5500);
  });

  it('rejects non-finite and negative variant prices', () => {
    for (const price of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => normalizeVariants([{
        size: 'M', color: 'Obsidian', sku: 'BAD', price, stock: 1,
      }], [], 5000)).toThrow('Variant price for BAD must be a non-negative number.');
    }
  });
});
