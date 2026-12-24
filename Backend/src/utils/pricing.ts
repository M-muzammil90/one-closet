export type DiscountType = 'percentage' | 'fixed' | null;

export interface PricingInput {
  price: number;
  compareAtPrice?: number | null;
  salePrice?: number | null;
  discountType?: DiscountType;
  discountValue?: number | null;
  discountStartAt?: Date | string | null;
  discountEndAt?: Date | string | null;
  discountActive?: boolean;
}

export interface PricingResult {
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountPercent: number;
  onSale: boolean;
  compareAtPrice: number | null;
  discountSource: 'salePrice' | 'discount' | 'none';
}

function round2(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }

export function isDiscountWindowActive(input: PricingInput, now = new Date()) {
  if (input.discountActive === false) return false;
  const start = input.discountStartAt ? new Date(input.discountStartAt) : null;
  const end = input.discountEndAt ? new Date(input.discountEndAt) : null;
  if (start && !Number.isNaN(start.getTime()) && start > now) return false;
  if (end && !Number.isNaN(end.getTime()) && end < now) return false;
  return true;
}

export function computeProductPricing(input: PricingInput, now = new Date()): PricingResult {
  const originalPrice = round2(Math.max(0, Number(input.price || 0)));
  const compareAt = input.compareAtPrice == null || (input.compareAtPrice as any) === ''
    ? null
    : round2(Math.max(0, Number(input.compareAtPrice)));
  const compareAtPrice = compareAt != null && compareAt > originalPrice ? compareAt : null;

  let finalPrice = originalPrice;
  let discountSource: PricingResult['discountSource'] = 'none';

  // Explicit salePrice takes precedence when valid.
  if (input.salePrice != null && (input.salePrice as any) !== '') {
    const sale = round2(Number(input.salePrice));
    if (sale >= 0 && sale < originalPrice) {
      finalPrice = sale;
      discountSource = 'salePrice';
    }
  }

  // Discount rule applies only if no explicit salePrice won, and window is active.
  if (discountSource === 'none' && isDiscountWindowActive(input, now)) {
    const type = input.discountType || null;
    const value = Number(input.discountValue ?? 0);
    if (type === 'percentage' && value > 0 && value <= 100) {
      finalPrice = round2(Math.max(0, originalPrice - (originalPrice * value) / 100));
      discountSource = 'discount';
    } else if (type === 'fixed' && value > 0) {
      finalPrice = round2(Math.max(0, originalPrice - value));
      discountSource = 'discount';
    }
  }

  if (finalPrice > originalPrice) finalPrice = originalPrice;
  const discountAmount = round2(Math.max(0, originalPrice - finalPrice));
  const discountPercent = originalPrice > 0 ? round2((discountAmount / originalPrice) * 100) : 0;
  return {
    originalPrice,
    finalPrice,
    discountAmount,
    discountPercent,
    onSale: discountAmount > 0,
    compareAtPrice,
    discountSource,
  };
}

export function computeVariantFinalPrice(baseFinalPrice: number, variantPrice?: number | null) {
  if (variantPrice == null || (variantPrice as any) === '') return round2(baseFinalPrice);
  const v = Number(variantPrice);
  if (!Number.isFinite(v) || v < 0) return round2(baseFinalPrice);
  return round2(v);
}
