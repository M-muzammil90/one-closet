import { describe, expect, it } from 'vitest';
import { resolveVariant } from '../src/utils/variants.js';

const variants = [
  { _id: '65f000000000000000000001', sku: 'ZV-HD-BLK-M', color: 'Black', size: 'M', stock: 8 },
  { _id: '65f000000000000000000002', sku: 'ZV-HD-OLV-L', color: 'Olive', size: 'L', stock: 3 },
];

describe('resolveVariant', () => {
  it('resolves by exact variant id', () => {
    expect(resolveVariant(variants, { variantId: '65f000000000000000000001' })?.sku).toBe('ZV-HD-BLK-M');
  });

  it('falls back to color/size when the id is stale (deleted or re-created in admin)', () => {
    expect(resolveVariant(variants, {
      variantId: '65f000000000000000000099',
      color: 'Black',
      size: 'M',
    })?.sku).toBe('ZV-HD-BLK-M');
  });

  it('is case and whitespace insensitive', () => {
    expect(resolveVariant(variants, {
      variantId: 'stale-id',
      color: '  olive ',
      size: ' l ',
    })?.sku).toBe('ZV-HD-OLV-L');
  });

  it('resolves by sku', () => {
    expect(resolveVariant(variants, { sku: 'zv-hd-blk-m' })?.sku).toBe('ZV-HD-BLK-M');
  });

  it('uses the closest in-stock variant as a last resort when checkout must not fail', () => {
    expect(resolveVariant(variants, {
      variantId: 'stale-id',
      color: 'Discontinued colour',
      size: 'XL',
    }, { allowFallback: true, quantity: 2 })?.sku).toBe('ZV-HD-BLK-M');
  });

  it('returns null for an empty product with no variants', () => {
    expect(resolveVariant([], { variantId: 'anything' }, { allowFallback: true })).toBeNull();
  });
});
