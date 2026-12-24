
import mongoose from 'mongoose';

import { Product } from '../models/Product.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { Category } from '../models/Category.js';
import { Cart } from '../models/Cart.js';
import { Wishlist } from '../models/Wishlist.js';
import { Collection } from '../models/Collection.js';
import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { CheckoutIntent } from '../models/CheckoutIntent.js';

import { AppError, assertNoDataUrl } from '../utils/http.js';
import { slugifyText } from '../utils/crypto.js';
import { asObjectId, pagination } from '../utils/db.js';
import { resolveVariant } from '../utils/variants.js';
import { safeDeleteCloudinaryAssets } from '../utils/mediaCleanup.js';
import { computeProductPricing } from '../utils/pricing.js';

// --------------------------------------------------
// Types and constants
// --------------------------------------------------

type AnyRecord = Record<string, any>;

type Asset = {
  url?: string;
  publicId?: string;
};

type StockMeta = {
  actorUserId?: string;
  reason?: string;
};

const POPULATE = [
  { path: 'category', select: 'name slug department' },
  { path: 'subcategory', select: 'name slug department' },
];

const PRODUCT_FIELDS = [
  'title',
  'description',
  'shortDescription',
  'details',
  'care',
  'fabric',
  'materialComposition',
  'fit',
  'productType',
  'sku',
  'department',
  'price',
  'compareAtPrice',
  'salePrice',
  'inventoryStock',
  'lowStockThreshold',
  'status',
  'featured',
  'newArrival',
  'displayOrder',
] as const;

const VALID_STATUSES = ['active', 'draft', 'archived'];
const VALID_DEPARTMENTS = ['men', 'women', 'unisex'];

const HEX_COLOR =
  /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

// --------------------------------------------------
// General helpers
// --------------------------------------------------

function hasOwn(obj: AnyRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function cleanText(value: unknown, max = 5000): string {
  return String(value ?? '').trim().slice(0, max);
}

function cleanStringArray(value: unknown, max = 50): string[] {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .map((item) => cleanText(item, 200))
        .filter(Boolean)
    ),
  ].slice(0, max);
}

function parseBoolean(value: unknown, label: string): boolean {
  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }

  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }

  throw new AppError(400, `Invalid ${label}.`);
}

function parseNonNegativeNumber(
  value: unknown,
  label: string,
  nullable = false
): number | null {
  if (value == null || value === '') {
    if (nullable) return null;
    throw new AppError(400, `${label} is required.`);
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new AppError(400, `${label} must be a non-negative number.`);
  }

  return number;
}

function parseStock(value: unknown, label = 'Stock'): number {
  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < 0
  ) {
    throw new AppError(400, `${label} must be a non-negative integer.`);
  }

  return number;
}

function parseDate(value: unknown, label: string): Date | null {
  if (value === null || value === '') return null;

  const date = new Date(value as string);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, `Invalid ${label}.`);
  }

  return date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// --------------------------------------------------
// Image normalization
// --------------------------------------------------

function normalizeImages(images: unknown): AnyRecord[] {
  if (images == null) return [];

  if (!Array.isArray(images)) {
    throw new AppError(400, 'Product images must be an array.');
  }

  if (images.length > 20) {
    throw new AppError(400, 'Maximum 20 product images are allowed.');
  }

  return images
    .map((image: AnyRecord) => {
      const url = cleanText(image?.url, 2048);

      if (url) {
        assertNoDataUrl(url, 'Product image');
      }

      return {
        url,
        alt: cleanText(image?.alt, 160),
        publicId: cleanText(image?.publicId, 255),
        preset: cleanText(image?.preset, 100),
        tone: cleanText(image?.tone, 40),
      };
    })
    .filter((image) => image.url);
}

function normalizeVariantImages(images: unknown): AnyRecord[] {
  if (images == null) return [];

  if (!Array.isArray(images)) {
    throw new AppError(400, 'Variant images must be an array.');
  }

  if (images.length > 20) {
    throw new AppError(400, 'Maximum 20 variant images are allowed.');
  }

  return images
    .map((image: AnyRecord) => {
      const url = cleanText(image?.url, 2048);

      if (url) {
        assertNoDataUrl(url, 'Variant image');
      }

      return {
        url,
        alt: cleanText(image?.alt, 160),
        publicId: cleanText(image?.publicId, 255),
      };
    })
    .filter((image) => image.url);
}

// --------------------------------------------------
// Colors
// --------------------------------------------------

function normalizeColors(colors: unknown): AnyRecord[] {
  if (colors == null) return [];

  if (!Array.isArray(colors)) {
    throw new AppError(400, 'Colors must be an array.');
  }

  const result: AnyRecord[] = [];
  const seen = new Set<string>();

  for (const color of colors) {
    const name = cleanText(color?.name, 60);

    if (!name) continue;

    const key = name.toLowerCase();

    if (seen.has(key)) {
      throw new AppError(400, `Duplicate color: ${name}`);
    }

    seen.add(key);

    const hex = cleanText(color?.hex, 10);

    if (hex && !HEX_COLOR.test(hex)) {
      throw new AppError(400, `Invalid color hex for ${name}.`);
    }

    const imageIndex = Number(color?.imageIndex ?? 0);

    if (!Number.isSafeInteger(imageIndex) || imageIndex < 0) {
      throw new AppError(400, `Invalid image index for ${name}.`);
    }

    result.push({
      name,
      hex: hex || '#111111',
      slug: slugifyText(color?.slug || name),
      imageIndex,
      tone: cleanText(color?.tone, 40),
    });
  }

  return result;
}

// --------------------------------------------------
// Variants
// --------------------------------------------------

export function normalizeVariants(
  variants: unknown,
  existingVariants: AnyRecord[] = [],
  defaultPrice: unknown = null
): AnyRecord[] {
  if (variants == null) return [];

  if (!Array.isArray(variants)) {
    throw new AppError(400, 'Variants must be an array.');
  }

  if (variants.length > 200) {
    throw new AppError(400, 'Maximum 200 variants are allowed.');
  }

  const existingById = new Map<string, AnyRecord>();
  const existingBySku = new Map<string, AnyRecord>();

  for (const variant of existingVariants) {
    if (variant._id) {
      existingById.set(String(variant._id), variant);
    }

    if (variant.sku) {
      existingBySku.set(String(variant.sku).toLowerCase(), variant);
    }
  }

  const seenSkus = new Set<string>();

  return variants.map((variant: AnyRecord) => {
    const size = cleanText(variant?.size, 40);
    const color = cleanText(variant?.color, 60);
    const sku = cleanText(variant?.sku, 80);

    if (!size || !color || !sku) {
      throw new AppError(
        400,
        'Each variant requires size, color, and SKU.'
      );
    }

    const skuKey = sku.toLowerCase();

    if (seenSkus.has(skuKey)) {
      throw new AppError(400, `Duplicate variant SKU: ${sku}`);
    }

    seenSkus.add(skuKey);

    const old =
      (variant?._id && existingById.get(String(variant._id))) ||
      existingBySku.get(skuKey);

    const stock = parseStock(variant.stock ?? old?.stock ?? 0);

    // Never reset existing reserved stock during product updates.
  const reservedStock = parseStock(
  old?.reservedStock ?? 0,
  'Reserved stock'
);

    if (stock < reservedStock) {
      throw new AppError(
        400,
        `Stock for ${sku} cannot be lower than reserved stock (${reservedStock}).`
      );
    }

    const price = parseNonNegativeNumber(
      hasOwn(variant, 'price') ? variant.price : old?.price ?? null,
      `Variant price for ${sku}`,
      true
    );

    const salePrice = parseNonNegativeNumber(
      hasOwn(variant, 'salePrice') ? variant.salePrice : old?.salePrice ?? null,
      `Variant sale price for ${sku}`,
      true
    );

    const effectiveBasePrice = price ?? parseNonNegativeNumber(
      defaultPrice,
      `Price for ${sku}`
    )!;

    if (salePrice !== null && salePrice > effectiveBasePrice) {
      throw new AppError(
        400,
        `Variant sale price cannot exceed price for SKU ${sku}.`
      );
    }

    const colorHex = cleanText(variant.colorHex, 10);

    if (colorHex && !HEX_COLOR.test(colorHex)) {
      throw new AppError(400, `Invalid color hex for SKU ${sku}.`);
    }

    return {
      ...(old?._id ? { _id: old._id } : {}),
      size,
      color,
      colorHex,
      sku,
      stock,
      reservedStock,
      price,
      salePrice,
      images: normalizeVariantImages(variant.images),
      active: variant.active === undefined
        ? old?.active !== false
        : parseBoolean(variant.active, 'variant active status'),
    };
  });
}

// --------------------------------------------------
// Pricing and discounts
// --------------------------------------------------

function normalizeDiscount(payload: AnyRecord): AnyRecord {
  const result: AnyRecord = {};

  if (hasOwn(payload, 'discountType')) {
    const type = payload.discountType;

    if (type !== null && type !== '' &&
        type !== 'percentage' && type !== 'fixed') {
      throw new AppError(400, 'Invalid discount type.');
    }

    result.discountType = type || null;
  }

  if (hasOwn(payload, 'discountValue')) {
    result.discountValue = parseNonNegativeNumber(
      payload.discountValue,
      'Discount value',
      true
    );
  }

  if (hasOwn(payload, 'discountStartAt')) {
    result.discountStartAt = parseDate(
      payload.discountStartAt,
      'discount start date'
    );
  }

  if (hasOwn(payload, 'discountEndAt')) {
    result.discountEndAt = parseDate(
      payload.discountEndAt,
      'discount end date'
    );
  }

  if (hasOwn(payload, 'discountActive')) {
    result.discountActive = parseBoolean(
      payload.discountActive,
      'discount active status'
    );
  }

  return result;
}

function validatePricingFields(payload: AnyRecord): void {
  const price = parseNonNegativeNumber(payload.price, 'Price')!;

  const compareAtPrice = parseNonNegativeNumber(
    payload.compareAtPrice,
    'Compare-at price',
    true
  );

  const salePrice = parseNonNegativeNumber(
    payload.salePrice,
    'Sale price',
    true
  );

  if (salePrice !== null && salePrice > price) {
    throw new AppError(
      400,
      'Sale price cannot exceed regular price.'
    );
  }

  const type = payload.discountType ?? null;
  const value = payload.discountValue == null
    ? null
    : Number(payload.discountValue);

  if (type && value === null) {
    throw new AppError(400, 'Discount value is required.');
  }

  if (!type && value !== null && value !== 0) {
    throw new AppError(400, 'Discount type is required.');
  }

  if (type === 'percentage' && value !== null && value > 100) {
    throw new AppError(
      400,
      'Percentage discount cannot exceed 100%.'
    );
  }

  if (type === 'fixed' && value !== null && value > price) {
    throw new AppError(
      400,
      'Fixed discount cannot exceed regular price.'
    );
  }

  if (
    payload.discountStartAt &&
    payload.discountEndAt &&
    payload.discountStartAt > payload.discountEndAt
  ) {
    throw new AppError(
      400,
      'Discount start date must be before end date.'
    );
  }

  // Keep compareAtPrice available for storefront comparison.
  void compareAtPrice;
}

// --------------------------------------------------
// Product decoration
// --------------------------------------------------

function decorateProduct(doc: any): any {
  const product =
    typeof doc?.toObject === 'function'
      ? doc.toObject()
      : { ...doc };

  const pricing = computeProductPricing(product);

  product.pricing = pricing;
  product.effectivePrice = pricing.finalPrice;
  product.originalPrice = pricing.originalPrice;
  product.isOnSale = pricing.onSale;
  product.discountPercent = pricing.discountPercent;

  if (Array.isArray(product.variants)) {
    product.variants = product.variants.map((variant: AnyRecord) => {
      const basePrice =
        variant.price != null
          ? Number(variant.price)
          : pricing.originalPrice;

      const variantPricing = computeProductPricing({
        price: basePrice,
        salePrice: variant.salePrice,
        discountType: variant.price == null
          ? product.discountType
          : null,
        discountValue: variant.price == null
          ? product.discountValue
          : null,
        discountStartAt: variant.price == null
          ? product.discountStartAt
          : null,
        discountEndAt: variant.price == null
          ? product.discountEndAt
          : null,
        discountActive: variant.price == null
          ? product.discountActive
          : false,
      });

      return {
        ...variant,
        effectivePrice: variantPricing.finalPrice,
        originalPrice: variantPricing.originalPrice,
        isOnSale: variantPricing.onSale,
        discountPercent: variantPricing.discountPercent,
        availableStock: Math.max(
          0,
          Number(variant.stock || 0) -
          Number(variant.reservedStock || 0)
        ),
      };
    });
  }

  if (product.inventoryStock != null) {
    product.availableStock = Math.max(
      0,
      Number(product.inventoryStock) -
      Number(product.reservedStock || 0)
    );
  }

  return product;
}

// --------------------------------------------------
// Database helpers
// --------------------------------------------------

async function assertCategory(
  id: unknown,
  label: string
): Promise<mongoose.Types.ObjectId> {
  if (!id) {
    throw new AppError(400, `${label} is required.`);
  }

  const objectId = asObjectId(String(id), label);
  const category = await Category.findById(objectId);

  if (!category) {
    throw new AppError(400, `Invalid ${label}.`);
  }

  if ((category as any).archived) {
    throw new AppError(400, `${label} is archived.`);
  }

  return objectId;
}

function buildProductFields(payload: AnyRecord): AnyRecord {
  const result: AnyRecord = {};

  for (const field of PRODUCT_FIELDS) {
    if (!hasOwn(payload, field)) continue;

    result[field] = payload[field];
  }

  if (hasOwn(payload, 'title')) {
    result.title = cleanText(payload.title, 160);

    if (!result.title) {
      throw new AppError(400, 'Product title is required.');
    }
  }

  if (hasOwn(payload, 'description')) {
    result.description = cleanText(payload.description, 10000);
  }

  if (hasOwn(payload, 'shortDescription')) {
    result.shortDescription = cleanText(payload.shortDescription, 300);
  }

  if (hasOwn(payload, 'sku')) {
    result.sku = cleanText(payload.sku, 80);
  }

  if (hasOwn(payload, 'department')) {
    if (!VALID_DEPARTMENTS.includes(payload.department)) {
      throw new AppError(400, 'Invalid product department.');
    }
  }

  if (hasOwn(payload, 'status')) {
    if (!VALID_STATUSES.includes(payload.status)) {
      throw new AppError(400, 'Invalid product status.');
    }
  }

  for (const field of [
    'price',
    'compareAtPrice',
    'salePrice',
    'inventoryStock',
    'lowStockThreshold',
    'displayOrder',
  ]) {
    if (!hasOwn(payload, field)) continue;

    if (field === 'displayOrder') {
      const number = Number(payload[field]);

      if (!Number.isSafeInteger(number)) {
        throw new AppError(400, 'Invalid display order.');
      }

      result[field] = number;
    } else if (field === 'inventoryStock' && payload[field] === null) {
      result[field] = null;
    } else {
      result[field] = parseNonNegativeNumber(
        payload[field],
        field
      );
    }
  }

  for (const field of ['featured', 'newArrival']) {
    if (hasOwn(payload, field)) {
      result[field] = parseBoolean(payload[field], field);
    }
  }

  for (const field of ['details', 'care', 'tags', 'sizes']) {
    if (hasOwn(payload, field)) {
      result[field] = cleanStringArray(
        payload[field],
        field === 'sizes' ? 30 : 40
      );
    }
  }

  if (hasOwn(payload, 'tags')) {
    result.tags = result.tags.map((tag: string) => tag.toLowerCase());
  }

  for (const field of [
    'fabric',
    'materialComposition',
    'fit',
    'productType',
  ]) {
    if (hasOwn(payload, field)) {
      result[field] = cleanText(payload[field], 160);
    }
  }

  return result;
}

function normalizeSeo(seo: AnyRecord): AnyRecord {
  return {
    title: cleanText(seo?.title, 160),
    description: cleanText(seo?.description, 300),
  };
}

function getProductAssets(product: AnyRecord): Asset[] {
  const assets: Asset[] = [];

  for (const image of product.images || []) {
    if (image?.publicId) {
      assets.push({
        url: image.url,
        publicId: image.publicId,
      });
    }
  }

  for (const variant of product.variants || []) {
    for (const image of variant.images || []) {
      if (image?.publicId) {
        assets.push({
          url: image.url,
          publicId: image.publicId,
        });
      }
    }
  }

  return assets;
}

function findRemovedAssets(
  oldProduct: AnyRecord,
  newProduct: AnyRecord
): Asset[] {
  const retainedIds = new Set(
    getProductAssets(newProduct)
      .map((asset) => asset.publicId)
      .filter(Boolean)
  );

  const unique = new Map<string, Asset>();

  for (const asset of getProductAssets(oldProduct)) {
    if (!asset.publicId || retainedIds.has(asset.publicId)) continue;

    unique.set(asset.publicId, asset);
  }

  return [...unique.values()];
}

async function populateProduct(product: any) {
  return product.populate(POPULATE);
}

// --------------------------------------------------
// List products
// --------------------------------------------------

export async function listProducts(
  query: AnyRecord,
  isAdmin = false
) {
  const { page, limit, skip } = pagination({
    ...query,
    limit: query.limit || '20',
  });

  const filter: AnyRecord = {};

  const includeAll =
    isAdmin &&
    (query.admin === 'true' || query.includeAll === 'true');

  if (!includeAll) {
    filter.status = 'active';
  } else if (query.status && query.status !== 'all') {
    if (!VALID_STATUSES.includes(String(query.status))) {
      throw new AppError(400, 'Invalid product status filter.');
    }

    filter.status = query.status;
  }

  if (query.department && query.department !== 'all') {
    if (!VALID_DEPARTMENTS.includes(String(query.department))) {
      throw new AppError(400, 'Invalid department filter.');
    }

    filter.department = query.department;
  }

  if (query.category) {
    const category = await Category.findOne({
      slug: String(query.category).toLowerCase(),
    }).select('_id');

    filter.category = category?._id ?? null;
  }

  if (query.subcategory) {
    const subcategory = await Category.findOne({
      slug: String(query.subcategory).toLowerCase(),
    }).select('_id');

    filter.subcategory = subcategory?._id ?? null;
  }

  if (query.featured === 'true') filter.featured = true;
  if (query.newArrival === 'true') filter.newArrival = true;

  if (query.search) {
    const search = cleanText(query.search, 100);

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');

      filter.$or = [
        { title: regex },
        { description: regex },
        { shortDescription: regex },
        { fabric: regex },
        { sku: regex },
        { tags: regex },
      ];
    }
  }

  if (query.minPrice || query.maxPrice) {
    const min = query.minPrice
      ? parseNonNegativeNumber(query.minPrice, 'Minimum price')
      : null;

    const max = query.maxPrice
      ? parseNonNegativeNumber(query.maxPrice, 'Maximum price')
      : null;

    if (min !== null && max !== null && min > max) {
      throw new AppError(400, 'Minimum price cannot exceed maximum price.');
    }

    filter.price = {};

    if (min !== null) filter.price.$gte = min;
    if (max !== null) filter.price.$lte = max;
  }

  const sortMap: Record<string, AnyRecord> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    featured: {
      featured: -1,
      displayOrder: 1,
      createdAt: -1,
    },
    order: {
      displayOrder: 1,
      createdAt: -1,
    },
  };

  const sort = sortMap[String(query.sort || 'featured')]
    || sortMap.featured;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate(POPULATE)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    items: items.map(decorateProduct),
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  };
}

// --------------------------------------------------
// Get product
// --------------------------------------------------

export async function getProductBySlug(
  slug: string,
  isAdmin = false
) {
  const filter: AnyRecord = {
    slug: cleanText(slug, 180).toLowerCase(),
  };

  if (!isAdmin) filter.status = 'active';

  const product = await Product.findOne(filter)
    .populate(POPULATE);

  if (!product) {
    throw new AppError(404, 'Product not found.');
  }

  return decorateProduct(product);
}

export async function getProductById(id: string) {
  const product = await Product.findById(
    asObjectId(id, 'product id')
  ).populate(POPULATE);

  if (!product) {
    throw new AppError(404, 'Product not found.');
  }

  return decorateProduct(product);
}

// --------------------------------------------------
// Create product
// --------------------------------------------------

export async function createProduct(payload: AnyRecord) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError(400, 'Invalid product payload.');
  }

  const fields = buildProductFields(payload);

  if (!fields.title) {
    throw new AppError(400, 'Product title is required.');
  }

  if (!hasOwn(payload, 'price') || fields.price == null) {
    throw new AppError(400, 'Product price is required.');
  }

  const slug = slugifyText(payload.slug || fields.title);

  if (!slug) {
    throw new AppError(400, 'A valid product slug is required.');
  }

  const category = await assertCategory(
    payload.category,
    'category'
  );

  const subcategory = payload.subcategory
    ? await assertCategory(payload.subcategory, 'subcategory')
    : null;

  const variants = normalizeVariants(payload.variants, [], fields.price);

  const colors = normalizeColors(payload.colors);

  const sizes = cleanStringArray(payload.sizes, 30);

  const inventoryStock = fields.inventoryStock ?? null;

  // Avoid two competing stock sources for one product.
  if (variants.length > 0 && inventoryStock != null) {
    throw new AppError(
      400,
      'Variant products must use variant stock, not product-level inventoryStock.'
    );
  }

  const productData: AnyRecord = {
    ...fields,
    slug,
    category,
    subcategory,
    description: fields.description || '',
    shortDescription: fields.shortDescription || '',
    details: cleanStringArray(payload.details, 40),
    care: cleanStringArray(payload.care, 40),
    tags: cleanStringArray(payload.tags, 40).map((tag) => tag.toLowerCase()),
    sizes,
    images: normalizeImages(payload.images),
    colors,
    variants,
    seo: normalizeSeo(payload.seo || {}),
    inventoryStock,
  };

  Object.assign(productData, normalizeDiscount(payload));

  if (variants.length > 0) {
    const variantSizes = [...new Set(variants.map((v) => v.size))];
    const variantColors = [...new Set(variants.map((v) => v.color))];

    if (productData.sizes.length === 0) {
      productData.sizes = variantSizes;
    }

    if (productData.colors.length === 0) {
      productData.colors = variantColors.map((name) => ({
        name,
        hex: '#111111',
        slug: slugifyText(name),
        imageIndex: 0,
        tone: '',
      }));
    }
  }

  validatePricingFields(productData);

  try {
    const product = await Product.create(productData);

    return decorateProduct(
      await populateProduct(product)
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new AppError(409, 'Product slug or SKU already exists.');
    }

    throw error;
  }
}

// --------------------------------------------------
// Update product
// --------------------------------------------------

export async function updateProduct(
  id: string,
  payload: AnyRecord
) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError(400, 'Invalid product payload.');
  }

  const objectId = asObjectId(id, 'product id');

  const existing = await Product.findById(objectId);

  if (!existing) {
    throw new AppError(404, 'Product not found.');
  }

  const update = buildProductFields(payload);

  if (hasOwn(payload, 'slug') || hasOwn(payload, 'title')) {
    const slug = slugifyText(
      payload.slug || update.title || existing.title
    );

    if (!slug) {
      throw new AppError(400, 'Invalid product slug.');
    }

    update.slug = slug;
  }

  if (hasOwn(payload, 'category')) {
    update.category = await assertCategory(
      payload.category,
      'category'
    );
  }

  if (hasOwn(payload, 'subcategory')) {
    update.subcategory = payload.subcategory
      ? await assertCategory(payload.subcategory, 'subcategory')
      : null;
  }

  if (hasOwn(payload, 'images')) {
    update.images = normalizeImages(payload.images);
  }

  if (hasOwn(payload, 'colors')) {
    update.colors = normalizeColors(payload.colors);
  }

  if (hasOwn(payload, 'variants')) {
    update.variants = normalizeVariants(
      payload.variants,
      existing.variants as any[],
      hasOwn(update, 'price') ? update.price : existing.price
    );
  }

  if (hasOwn(payload, 'sizes')) {
    update.sizes = cleanStringArray(payload.sizes, 30);
  }

  if (hasOwn(payload, 'details')) {
    update.details = cleanStringArray(payload.details, 40);
  }

  if (hasOwn(payload, 'care')) {
    update.care = cleanStringArray(payload.care, 40);
  }

  if (hasOwn(payload, 'tags')) {
    update.tags = cleanStringArray(payload.tags, 40)
      .map((tag) => tag.toLowerCase());
  }

  if (hasOwn(payload, 'seo')) {
    update.seo = normalizeSeo(payload.seo || {});
  }

  Object.assign(update, normalizeDiscount(payload));

  // Prevent changing a variant product into a simple product
  // while variants still exist.
  const finalVariants = hasOwn(update, 'variants')
    ? update.variants
    : existing.variants;

  const finalInventoryStock = hasOwn(update, 'inventoryStock')
    ? update.inventoryStock
    : existing.inventoryStock;

  if (finalVariants.length > 0 && finalInventoryStock != null) {
    throw new AppError(
      400,
      'Variant products must use variant stock, not product-level inventoryStock.'
    );
  }

  if (hasOwn(update, 'inventoryStock') && update.inventoryStock != null) {
    const reserved = Number(
      (existing as any).reservedStock || 0
    );

    if (update.inventoryStock < reserved) {
      throw new AppError(
        400,
        'Stock cannot be lower than reserved stock.'
      );
    }
  }

  const merged = {
    ...existing.toObject(),
    ...update,
  };

  validatePricingFields(merged);

  const oldProduct = existing.toObject();

  // Derive legacy sizes/colors when variants are supplied.
  if (Array.isArray(update.variants) && update.variants.length > 0) {
    const variantSizes = [...new Set(update.variants.map((v: AnyRecord) => v.size))];
    const variantColors = [...new Set(update.variants.map((v: AnyRecord) => v.color))];

    if (!hasOwn(update, 'sizes') || update.sizes.length === 0) {
      update.sizes = variantSizes;
    }

    if (!hasOwn(update, 'colors') || update.colors.length === 0) {
      update.colors = variantColors.map((name: string) => ({
        name,
        hex: '#111111',
        slug: slugifyText(name),
        imageIndex: 0,
        tone: '',
      }));
    }
  }

  try {
    // Document save keeps Mongoose validation and middleware active.
    existing.set(update);

    const saved = await existing.save();

    const item = await populateProduct(saved);

    const removedAssets = findRemovedAssets(
      oldProduct,
      item.toObject()
    );

    if (removedAssets.length > 0) {
      await safeDeleteCloudinaryAssets(removedAssets);
    }

    return decorateProduct(item);
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new AppError(409, 'Product slug or SKU already exists.');
    }

    throw error;
  }
}

// --------------------------------------------------
// Permanently delete product
// --------------------------------------------------

export async function deleteProduct(id: string) {
  const objectId = asObjectId(id, 'product id');
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(objectId).session(session);
      if (!product) throw new AppError(404, 'Product not found.');

      const activeCheckout = await CheckoutIntent.findOne({
        status: {
          $in: [
            'pending_otp',
            'otp_sent',
            'otp_verified',
            'price_confirmation_required',
            'order_creating',
          ],
        },
        expiresAt: { $gt: new Date() },
        'validatedCartSnapshot.product': objectId,
      }).select('_id').session(session);

      if (activeCheckout) {
        throw new AppError(
          409,
          'This product is in an active checkout. Try deleting it again after that checkout expires or completes.'
        );
      }

      await Cart.updateMany(
        { 'items.product': objectId },
        { $pull: { items: { product: objectId } } },
        { session }
      );
      await Wishlist.updateMany(
        { products: objectId },
        { $pull: { products: objectId } },
        { session }
      );
      await Collection.updateMany(
        { productIds: objectId },
        { $pull: { productIds: objectId } },
        { session }
      );

      // Reviews belong to this product and are no longer meaningful without it.
      await Review.deleteMany({ product: objectId }, { session });

      // Keep order item snapshots intact while removing the live product reference.
      await Order.updateMany(
        { 'items.product': objectId },
        { $set: { 'items.$[item].product': null } },
        { session, arrayFilters: [{ 'item.product': objectId }] }
      );

      // InventoryHistory is an immutable audit record; keep its product id and snapshots.
      const result = await Product.deleteOne({ _id: objectId }, { session });
      if (result.deletedCount !== 1) {
        throw new AppError(404, 'Product not found.');
      }
    });

    return { deleted: true, id: String(objectId) };
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// Variant inventory adjustment
// --------------------------------------------------

export async function updateVariantStock(
  productId: string,
  variantId: string,
  stock: number,
  meta?: StockMeta
) {
  const objectId = asObjectId(productId, 'product id');
  const cleanStock = parseStock(stock);

  const session = await mongoose.startSession();

  let updatedProduct: any = null;

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(objectId).session(session);

      if (!product) {
        throw new AppError(404, 'Product not found.');
      }

      const variant: any = resolveVariant(
        product.variants as any[],
        { variantId, sku: variantId }
      );

      if (!variant) {
        throw new AppError(404, 'Variant not found.');
      }

      const previousStock = Number(variant.stock || 0);
      const reservedStock = Number(variant.reservedStock || 0);

      if (cleanStock < reservedStock) {
        throw new AppError(
          400,
          `Stock cannot be lower than reserved stock (${reservedStock}).`
        );
      }

      const delta = cleanStock - previousStock;

      if (delta === 0) {
        updatedProduct = product;
        return;
      }

      variant.stock = cleanStock;

      await product.save({ session });

      await InventoryHistory.create(
        [{
          product: product._id,
          variantId: String(variant._id),
          sku: variant.sku || '',
          productTitle: product.title,
          variantLabel: [variant.color, variant.size]
            .filter(Boolean)
            .join(' / '),
          previousStock,
          newStock: cleanStock,
          quantityChanged: delta,
          adjustmentType: 'manual_adjustment',
          reason: cleanText(
            meta?.reason || 'Manual stock adjustment',
            500
          ),
          adminUser: meta?.actorUserId
            ? asObjectId(meta.actorUserId, 'admin user id')
            : null,
        }],
        { session }
      );

      updatedProduct = product;
    });

    if (!updatedProduct) {
      throw new AppError(500, 'Stock update failed.');
    }

    return decorateProduct(
      await populateProduct(updatedProduct)
    );
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// Simple product inventory adjustment
// --------------------------------------------------

export async function updateProductInventoryStock(
  productId: string,
  stock: number,
  meta?: StockMeta
) {
  const objectId = asObjectId(productId, 'product id');
  const cleanStock = parseStock(stock);

  const session = await mongoose.startSession();

  let updatedProduct: any = null;

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(objectId).session(session);

      if (!product) {
        throw new AppError(404, 'Product not found.');
      }

      if (product.variants.length > 0) {
        throw new AppError(
          400,
          'Use variant inventory adjustment for this product.'
        );
      }

      const previousStock = Number(product.inventoryStock || 0);

      if (cleanStock === previousStock) {
        updatedProduct = product;
        return;
      }

      const delta = cleanStock - previousStock;

      product.inventoryStock = cleanStock;

      await product.save({ session });

      await InventoryHistory.create(
        [{
          product: product._id,
          variantId: '',
          sku: product.sku || '',
          productTitle: product.title,
          variantLabel: 'Simple product',
          previousStock,
          newStock: cleanStock,
          quantityChanged: delta,
          adjustmentType: 'manual_adjustment',
          reason: cleanText(
            meta?.reason || 'Manual stock adjustment',
            500
          ),
          adminUser: meta?.actorUserId
            ? asObjectId(meta.actorUserId, 'admin user id')
            : null,
        }],
        { session }
      );

      updatedProduct = product;
    });

    if (!updatedProduct) {
      throw new AppError(500, 'Inventory update failed.');
    }

    return decorateProduct(
      await populateProduct(updatedProduct)
    );
  } finally {
    await session.endSession();
  }
}
