import type { Types } from 'mongoose';

export interface VariantLike {
  _id?: Types.ObjectId | string;
  id?: string;
  sku?: string;
  color?: string;
  size?: string;
  stock?: number;
  reservedStock?: number;
  price?: number | null;
  salePrice?: number | null;
  active?: boolean;
}

export interface VariantRef {
  variantId?: string | null;
  sku?: string | null;
  color?: string | null;
  size?: string | null;
}

interface ResolveOptions {
  /** If nothing matches, pick the closest in-stock variant instead of failing checkout. */
  allowFallback?: boolean;
  quantity?: number;
}

/** Case/space insensitive comparison so admin edits (e.g. "Black" vs "black") never break checkout. */
function normalize(value?: string | null) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function variantId(v: VariantLike) {
  return String(v._id ?? v.id ?? '');
}

/**
 * Single source of truth for resolving a cart/snapshot line to a product variant.
 *
 * Order of attempts:
 *   1. exact variant id (string-safe, survives stale ids from older carts)
 *   2. sku
 *   3. normalized color + size
 *   4. normalized color only / size only (handles renamed variants)
 *   5. optional closest in-stock fallback (keeps stale carts checkout-able)
 */
export function resolveVariant(
  variants: VariantLike[] | null | undefined,
  ref: VariantRef,
  options: ResolveOptions = {}
): VariantLike | null {
  const list = Array.isArray(variants) ? variants : [];
  if (list.length === 0) return null;

  const id = String(ref.variantId ?? '').trim();
  if (id) {
    const byId = list.find((v) => variantId(v) === id);
    if (byId) return byId;
  }

  const sku = normalize(ref.sku);
  if (sku) {
    const bySku = list.find((v) => normalize(v.sku) === sku);
    if (bySku) return bySku;
  }

  const color = normalize(ref.color);
  const size = normalize(ref.size);

  if (color && size) {
    const exact = list.find((v) => normalize(v.color) === color && normalize(v.size) === size);
    if (exact) return exact;
  }
  if (color) {
    const byColor = list.find((v) => normalize(v.color) === color);
    if (byColor) return byColor;
  }
  if (size) {
    const bySize = list.find((v) => normalize(v.size) === size);
    if (bySize) return bySize;
  }

  if (options.allowFallback) {
    const qty = Math.max(1, Number(options.quantity ?? 1));
    const inStock = list.filter((v) => Number(v.stock ?? 0) >= qty && v.active !== false);
    if (inStock.length > 0) return inStock[0];
    return list.slice().sort((a, b) => Number(b.stock ?? 0) - Number(a.stock ?? 0))[0] ?? null;
  }

  return null;
}
