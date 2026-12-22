import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { AppError, assertNoDataUrl } from '../utils/http.js';
import { slugifyText } from '../utils/crypto.js';
import { asObjectId, pagination } from '../utils/db.js';
import { resolveVariant } from '../utils/variants.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';

export async function listProducts(query: any, isAdmin = false) {
  const { page, limit, skip } = pagination({ ...query, limit: query.limit || '20' });
  const filter: any = {};
  if (isAdmin && (query.admin === 'true' || query.includeAll === 'true')) {
    if (query.status && query.status !== 'all') filter.status = query.status;
  } else {
    filter.status = 'active';
  }
  if (query.department && query.department !== 'all') filter.department = query.department;
  if (query.category) {
    const cat = await Category.findOne({ slug: String(query.category).toLowerCase() });
    if (cat) filter.category = cat._id;
    else filter.category = null;
  }
  if (query.featured === 'true') filter.featured = true;
  if (query.newArrival === 'true') filter.newArrival = true;
  if (query.search) {
    const q = String(query.search).trim();
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { fabric: rx }, { sku: rx }];
    }
  }
  if (query.minPrice || query.maxPrice) {
    filter.price = {};
    if (query.minPrice) filter.price.$gte = Number(query.minPrice);
    if (query.maxPrice) filter.price.$lte = Number(query.maxPrice);
  }
  const sortMap: Record<string, any> = {
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    featured: { featured: -1, displayOrder: 1, createdAt: -1 },
    order: { displayOrder: 1, createdAt: -1 },
  };
  const sort = sortMap[String(query.sort || 'featured')] || sortMap.featured;
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug department').sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
}

export async function getProductBySlug(slug: string, isAdmin = false) {
  const filter: any = { slug: slug.toLowerCase() };
  if (!isAdmin) filter.status = 'active';
  const item = await Product.findOne(filter).populate('category', 'name slug department');
  if (!item) throw new AppError(404, 'Product not found');
  return item;
}

export async function getProductById(id: string) {
  const item = await Product.findById(asObjectId(id, 'product id')).populate('category', 'name slug department');
  if (!item) throw new AppError(404, 'Product not found');
  return item;
}

export async function createProduct(payload: any) {
  for (const img of payload.images || []) assertNoDataUrl(img?.url, 'Product image');
  const slug = slugifyText(payload.slug || payload.title);
  const exists = await Product.findOne({ slug });
  if (exists) throw new AppError(409, 'Product slug already exists');
  const categoryId = asObjectId(payload.category, 'category');
  const cat = await Category.findById(categoryId);
  if (!cat) throw new AppError(400, 'Invalid category');
  const product = await Product.create({
    ...payload,
    slug,
    title: payload.title.trim(),
    category: categoryId,
    sku: payload.sku || payload.skuPrefix || '',
  });
  return product.populate('category', 'name slug department');
}

export async function updateProduct(id: string, payload: any) {
  const _id = asObjectId(id, 'product id');
  for (const img of payload.images || []) assertNoDataUrl(img?.url, 'Product image');
  if (payload.slug) {
    payload.slug = slugifyText(payload.slug);
    const exists = await Product.findOne({ slug: payload.slug, _id: { $ne: _id } });
    if (exists) throw new AppError(409, 'Product slug already exists');
  }
  if (payload.category) {
    const categoryId = asObjectId(payload.category, 'category');
    const cat = await Category.findById(categoryId);
    if (!cat) throw new AppError(400, 'Invalid category');
    payload.category = categoryId;
  }
  const item = await Product.findByIdAndUpdate(_id, payload, { new: true, runValidators: true }).populate('category', 'name slug department');
  if (!item) throw new AppError(404, 'Product not found');
  return item;
}

export async function deleteProduct(id: string) {
  const _id = asObjectId(id, 'product id');
  const item = await Product.findByIdAndDelete(_id);
  if (!item) throw new AppError(404, 'Product not found');
  if (cloudinaryConfigured) {
    for (const img of (item.images || []) as any[]) {
      if (img?.publicId) {
        try { await cloudinary.uploader.destroy(img.publicId); } catch {}
      }
    }
  }
  return { deleted: true };
}

export async function updateVariantStock(productId: string, variantId: string, stock: number) {
  const _id = asObjectId(productId, 'product id');
  const cleanStock = Math.max(0, Math.floor(Number(stock) || 0));
  const product = await Product.findById(_id);
  if (!product) throw new AppError(404, 'Product not found');
  const variant: any = resolveVariant(product.variants as any[], { variantId, sku: variantId });
  if (!variant) throw new AppError(404, 'Variant not found');
  variant.stock = cleanStock;
  await product.save();
  return product.populate('category', 'name slug department');
}
