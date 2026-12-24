import { describe, expect, it } from 'vitest';
import { computeProductPricing, computeVariantFinalPrice } from '../src/utils/pricing.js';

describe('computeProductPricing', () => {
  it('returns base price when no discount', () => {
    const r = computeProductPricing({ price: 3500 });
    expect(r.finalPrice).toBe(3500);
    expect(r.originalPrice).toBe(3500);

    expect(r.onSale).toBe(false);
  });

  it('applies percentage discount when active', () => {
    const r = computeProductPricing({ price: 2000, discountType: 'percentage', discountValue: 10, discountActive: true });
    expect(r.finalPrice).toBe(1800);
    expect(r.discountPercent).toBe(10);
    expect(r.discountSource).toBe('discount');
  });

  it('applies fixed discount when active', () => {
    const r = computeProductPricing({ price: 2000, discountType: 'fixed', discountValue: 300, discountActive: true });
    expect(r.finalPrice).toBe(1700);
  });

  it('salePrice takes precedence over discount rule', () => {
    const r = computeProductPricing({ price: 2000, salePrice: 1500, discountType: 'percentage', discountValue: 10, discountActive: true });
    expect(r.finalPrice).toBe(1500);
    expect(r.discountSource).toBe('salePrice');
  });

  it('ignores expired discount window', () => {
    const r = computeProductPricing({ price: 2000, discountType: 'percentage', discountValue: 50, discountActive: true, discountEndAt: '2000-01-01' });
    expect(r.finalPrice).toBe(2000);
    expect(r.onSale).toBe(false);
  });

  it('clamps invalid percentage and does not exceed price', () => {
    const r = computeProductPricing({ price: 1000, discountType: 'fixed', discountValue: 5000, discountActive: true });
    expect(r.finalPrice).toBe(0);
  });

  it('exposes compareAtPrice only when greater than price', () => {
    expect(computeProductPricing({ price: 1000, compareAtPrice: 1200 }).compareAtPrice).toBe(1200);
    expect(computeProductPricing({ price: 1000, compareAtPrice: 900 }).compareAtPrice).toBeNull();
  });

  it('handles zero discount and disabled discount cleanly', () => {
    const zeroPct = computeProductPricing({ price: 1500, discountType: 'percentage', discountValue: 0, discountActive: true });
    expect(zeroPct.finalPrice).toBe(1500);
    expect(zeroPct.onSale).toBe(false);
    expect(zeroPct.discountPercent).toBe(0);

    const disabled = computeProductPricing({ price: 1500, discountType: 'percentage', discountValue: 25, discountActive: false });
    expect(disabled.finalPrice).toBe(1500);
    expect(disabled.onSale).toBe(false);
  });

  it('rounds percentage discounts consistently to 2 decimals and ignores >100% percentage', () => {
    const rounded = computeProductPricing({ price: 999, discountType: 'percentage', discountValue: 15, discountActive: true });
    expect(rounded.finalPrice).toBe(849.15);
    expect(rounded.discountAmount).toBe(149.85);
    expect(rounded.discountPercent).toBe(15);

    const overPct = computeProductPricing({ price: 1000, discountType: 'percentage', discountValue: 150, discountActive: true });
    expect(overPct.finalPrice).toBe(1000);
    expect(overPct.onSale).toBe(false);
  });

  it('handles variant price override safely without negative prices', () => {
    expect(computeVariantFinalPrice(1800, 2200)).toBe(2200);
    expect(computeVariantFinalPrice(1800, null)).toBe(1800);
    expect(computeVariantFinalPrice(1800, -50)).toBe(1800);
  });
});
