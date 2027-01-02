import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { AppError, assertNoDataUrl } from '../utils/http.js';
import { safeDeleteCloudinaryAssets } from '../utils/mediaCleanup.js';
import { slugifyText } from '../utils/crypto.js';
import { asObjectId } from '../utils/db.js';

export async function listCategories(query: any, isAdmin = false) {
  const filter: any = {};
  if (isAdmin) {
    if (query.active === 'true') filter.active = true;
    if (query.active === 'false') filter.active = false;
  } else {
    // Public storefront: only active, non-archived categories.
    filter.active = true;
    filter.archived = { $ne: true };
  }
  if (query.department) filter.department = query.department;
  if (query.showInNavigation === 'true') filter.showInNavigation = true;
  if (query.showOnHomepage === 'true') filter.showOnHomepage = true;
  if (query.parentCategory) filter.parentCategory = asObjectId(String(query.parentCategory), 'parentCategory');
  if (query.root === 'true') filter.parentCategory = null;
  const items = await Category.find(filter).sort({ displayOrder: 1, name: 1 });
  return items;
}
export async function getCategoryBySlug(slug: string) {
  const item = await Category.findOne({ slug: slug.toLowerCase(), active: true, archived: { $ne: true } });
  if (!item) throw new AppError(404, 'Category not found');
  return item;
}
export async function createCategory(payload: any) {
  assertNoDataUrl(payload.image, 'Category image');
  const name = String(payload.name || '').trim();
  if (!name) throw new AppError(400, 'Category name is required.');
  const slug = slugifyText(payload.slug || name);
  const exists = await Category.findOne({ slug });
  if (exists) throw new AppError(409, 'Category slug already exists');
  const doc: any = { ...payload, slug, name };
  if (payload.parentCategory) {
    doc.parentCategory = asObjectId(String(payload.parentCategory), 'parentCategory');
    const parent = await Category.findOne({ _id: doc.parentCategory, active: true, archived: { $ne: true } });
    if (!parent) throw new AppError(404, 'Parent category not found.');
  }
  else doc.parentCategory = null;
  try {
    return await Category.create(doc);
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Category slug already exists.');
    throw error;
  }
}
export async function updateCategory(id: string, payload: any) {
  const _id = asObjectId(id, 'category id');
  const existing = await Category.findById(_id);
  if (!existing) throw new AppError(404, 'Category not found');
  assertNoDataUrl(payload.image, 'Category image');
  const update: any = { ...payload };
  if (payload.slug !== undefined || payload.name !== undefined) {
    update.slug = slugifyText(payload.slug || payload.name || existing.name);
    const dup = await Category.findOne({ slug: update.slug, _id: { $ne: _id } });
    if (dup) throw new AppError(409, 'Category slug already exists');
  }
  if (payload.name !== undefined) {
    update.name = String(payload.name).trim();
    if (!update.name) throw new AppError(400, 'Category name is required.');
  }
  if (payload.parentCategory !== undefined) {
    update.parentCategory = payload.parentCategory ? asObjectId(String(payload.parentCategory), 'parentCategory') : null;
    if (update.parentCategory && String(update.parentCategory) === String(_id)) throw new AppError(400, 'Category cannot be its own parent.');
    if (update.parentCategory) {
      let parent = await Category.findById(update.parentCategory).select('parentCategory active archived');
      if (!parent || !parent.active || parent.archived) throw new AppError(404, 'Parent category not found.');
      const visited = new Set<string>();
      while (parent) {
        const parentId = String(parent._id);
        if (parentId === String(_id)) throw new AppError(400, 'Category hierarchy cannot contain a cycle.');
        if (visited.has(parentId)) throw new AppError(400, 'Existing category hierarchy contains a cycle.');
        visited.add(parentId);
        parent = parent.parentCategory
          ? await Category.findById(parent.parentCategory).select('parentCategory active archived')
          : null;
      }
    }
  }
  const oldPublicId = (existing as any).imagePublicId;
  const oldUrl = existing.image;
  let item;
  try {
    item = await Category.findByIdAndUpdate(_id, { $set: update }, { returnDocument: 'after', runValidators: true });
  } catch (error: any) {
    if (error?.code === 11000) throw new AppError(409, 'Category slug already exists.');
    throw error;
  }
  if (!item) throw new AppError(404, 'Category not found');
  if (oldPublicId && (payload.imagePublicId !== undefined && payload.imagePublicId !== oldPublicId || (payload.image !== undefined && payload.image !== oldUrl && payload.imagePublicId === undefined))) {
    await safeDeleteCloudinaryAssets([{ url: oldUrl, publicId: oldPublicId }]);
  }
  return item;
}
export async function deleteCategory(id: string) {
  const _id = asObjectId(id, 'category id');
  const item = await Category.findById(_id);
  if (!item) throw new AppError(404, 'Category not found');
  const [productCount, childCount] = await Promise.all([
    Product.countDocuments({ $or: [{ category: _id }, { subcategory: _id }] }),
    Category.countDocuments({ parentCategory: _id, archived: { $ne: true } }),
  ]);
  if (productCount > 0 || childCount > 0) {
    // Safe archive instead of destructive delete when referenced.
    item.active = false;
    (item as any).archived = true;
    await item.save();
    return { archived: true, id: String(item._id), reason: productCount > 0 ? 'CATEGORY_IN_USE' : 'CATEGORY_HAS_CHILDREN' };
  }
  const oldPublicId = (item as any).imagePublicId;
  const oldUrl = item.image;
  await item.deleteOne();
  if (oldPublicId) await safeDeleteCloudinaryAssets([{ url: oldUrl, publicId: oldPublicId }]);
  return { deleted: true };
}
