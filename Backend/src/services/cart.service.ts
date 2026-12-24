import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
import { resolveVariant } from '../utils/variants.js';
import crypto from 'crypto';
import { hashSha256 } from '../utils/crypto.js';
import { computeProductPricing } from '../utils/pricing.js';

// HMAC hash (matches checkout/order token hashing). Legacy plain SHA-256 is accepted for existing guest carts.
export function hashCartToken(token: string) { return hashSha256(token); }
function legacyHashCartToken(token: string) { return crypto.createHash('sha256').update(token).digest('hex'); }

async function getOrCreateCart(opts: { userId?: string; cartToken?: string }) {
  if (opts.userId) {
    let cart = await Cart.findOne({ user: asObjectId(opts.userId, 'user id') });
    if (!cart) cart = await Cart.create({ user: opts.userId, items: [] });
    return cart;
  }
  if (opts.cartToken) {
    const hash = hashCartToken(opts.cartToken);
    let cart = await Cart.findOne({ anonymousCartTokenHash: hash });
    if (!cart) {
      // Backward compat: migrate legacy plain-SHA256 guest cart tokens to HMAC hash.
      const legacy = legacyHashCartToken(opts.cartToken);
      cart = await Cart.findOne({ anonymousCartTokenHash: legacy });
      if (cart) { cart.anonymousCartTokenHash = hash; await cart.save(); }
    }
    if (!cart) cart = await Cart.create({ anonymousCartTokenHash: hash, items: [] });
    return cart;
  }
  throw new AppError(400, 'Cart identity missing');
}

function computeUnitPrice(product: any, variant?: any) {
  const basePrice = variant?.price != null ? Number(variant.price) : Number(product.price ?? 0);
  const pricing = computeProductPricing({
    price: basePrice,
    compareAtPrice: variant?.price == null ? product.compareAtPrice : null,
    salePrice: variant?.salePrice ?? (variant?.price == null ? product.salePrice : null),
    discountType: variant?.price == null ? product.discountType : null,
    discountValue: variant?.price == null ? product.discountValue : null,
    discountStartAt: variant?.price == null ? product.discountStartAt : null,
    discountEndAt: variant?.price == null ? product.discountEndAt : null,
    discountActive: variant?.price == null ? product.discountActive : false,
  });
  return pricing.finalPrice;
}

function isSimpleProduct(product: any) {
  return !Array.isArray(product.variants) || product.variants.length === 0;
}

function getAvailableStock(product: any, variant?: any) {
  if (variant) return Math.max(0, Number(variant.stock ?? 0)); // reservedStock is not used as a reservation lifecycle; keep field for backward compat
  // Simple products: use a virtual "default" stock if present in variants-like field? fallback to Infinity when not modeled.
  if (product.inventoryStock != null) return Math.max(0, Number(product.inventoryStock || 0));
  return Number.POSITIVE_INFINITY;
}

export async function getCart(opts: { userId?: string; cartToken?: string }) {
  const cart = await getOrCreateCart(opts);
  await cart.populate({ path: 'items.product', select: 'title slug images price compareAtPrice salePrice discountType discountValue discountStartAt discountEndAt discountActive status variants colors sizes inventoryStock' });
  cart.items = cart.items.filter((it: any) => it.product && it.product.status === 'active') as any;

  // Refresh snapshot prices (authoritative) for display.
  for (const it of cart.items as any[]) {
    const product: any = it.product;
    const variant = resolveVariant(product.variants as any[], { variantId: it.variantId, color: it.color, size: it.size });
    it.unitPriceSnapshot = computeUnitPrice(product, variant);
  }
  await cart.save();
  return cart;
}

export async function addItem(opts: { userId?: string; cartToken?: string; productId: string; variantId?: string; color?: string; size?: string; quantity: number }) {
  const cart = await getOrCreateCart(opts);
  const product = await Product.findById(asObjectId(opts.productId, 'product id'));
  if (!product || product.status !== 'active') throw new AppError(404, 'Product not available');
  const qty = Math.max(1, Math.min(20, Math.floor(opts.quantity || 1)));

  let variant: any = null;
  if (!isSimpleProduct(product)) {
    variant = resolveVariant(product.variants as any[], { variantId: opts.variantId, color: opts.color, size: opts.size });
    if (!variant) throw new AppError(400, 'Please select a valid variant');
    if (variant.active === false) throw new AppError(400, 'Selected variant is unavailable');
    const available = getAvailableStock(product, variant);
    if (available < qty) throw new AppError(400, 'Requested quantity exceeds available stock');
  }

  const keyMatch = (it: any) => String(it.product) === String(product._id)
    && String(it.variantId || '') === String(variant?._id || opts.variantId || '')
    && (it.color || '') === (opts.color || variant?.color || '')
    && (it.size || '') === (opts.size || variant?.size || '');

  const existing = cart.items.find(keyMatch);
  if (existing) {
    const next = existing.quantity + qty;
    if (variant) {
      const available = getAvailableStock(product, variant);
      if (available < next) throw new AppError(400, 'Requested quantity exceeds available stock');
    }
    existing.quantity = Math.min(20, next);
    existing.unitPriceSnapshot = computeUnitPrice(product, variant);
  } else {
    cart.items.push({
      product: product._id as any,
      variantId: String(variant?._id || opts.variantId || ''),
      color: opts.color || variant?.color || '',
      size: opts.size || variant?.size || '',
      quantity: qty,
      unitPriceSnapshot: computeUnitPrice(product, variant),
    } as any);
  }
  await cart.save();
  return getCart(opts);
}

export async function updateItem(opts: { userId?: string; cartToken?: string; itemId: string; quantity: number }) {
  const cart = await getOrCreateCart(opts);
  const item: any = cart.items.id(opts.itemId);
  if (!item) throw new AppError(404, 'Cart item not found');
  const qty = Math.floor(opts.quantity);
  if (qty <= 0) { item.deleteOne(); await cart.save(); return getCart(opts); }
  const product = await Product.findById(item.product);
  if (!product) { item.deleteOne(); await cart.save(); return getCart(opts); }
  const variant: any = resolveVariant(product.variants as any[], { variantId: item.variantId, color: item.color, size: item.size });
  if (!isSimpleProduct(product) && !variant) throw new AppError(400, 'Selected variant is unavailable');
  if (variant) {
    const available = getAvailableStock(product, variant);
    if (available < qty) throw new AppError(400, 'Requested quantity exceeds available stock');
  }
  item.quantity = Math.min(20, qty);
  item.unitPriceSnapshot = computeUnitPrice(product, variant);
  await cart.save();
  return getCart(opts);
}

export async function removeItem(opts: { userId?: string; cartToken?: string; itemId: string }) {
  const cart = await getOrCreateCart(opts);
  const item: any = cart.items.id(opts.itemId);
  if (item) { item.deleteOne(); await cart.save(); }
  return getCart(opts);
}

export async function clearCart(opts: { userId?: string; cartToken?: string }) {
  const cart = await getOrCreateCart(opts);
  cart.items = [] as any;
  await cart.save();
  return cart;
}

export async function mergeGuestCart(userId: string, cartToken?: string) {
  if (!cartToken) return;
  const guestHash = hashCartToken(cartToken);
  let guest = await Cart.findOne({ anonymousCartTokenHash: guestHash });
  if (!guest) {
    const legacy = legacyHashCartToken(cartToken);
    guest = await Cart.findOne({ anonymousCartTokenHash: legacy });
  }
  if (!guest || guest.items.length === 0) return;
  const userCart = await getOrCreateCart({ userId });
  for (const gi of guest.items) {
    const existing: any = userCart.items.find((it: any) => String(it.product) === String(gi.product) && String(it.variantId||'') === String(gi.variantId||'') && (it.color||'')===(gi.color||'') && (it.size||'')===(gi.size||''));
    if (existing) {
      existing.quantity = Math.min(20, existing.quantity + gi.quantity);
    } else {
      userCart.items.push({ product: gi.product, variantId: gi.variantId, color: gi.color, size: gi.size, quantity: Math.min(20, gi.quantity), unitPriceSnapshot: gi.unitPriceSnapshot } as any);
    }
  }
  await userCart.save();
  await guest.deleteOne();
}

