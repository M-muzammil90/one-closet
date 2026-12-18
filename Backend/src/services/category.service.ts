import { Category } from '../models/Category.js';
import { AppError, assertNoDataUrl } from '../utils/http.js';
import { slugifyText } from '../utils/crypto.js';
import { asObjectId } from '../utils/db.js';

export async function listCategories(query: any) {
  const filter: any = {};
  if (query.active === 'true') filter.active = true;
  if (query.department) filter.department = query.department;
  if (query.showInNavigation === 'true') filter.showInNavigation = true;
  if (query.showOnHomepage === 'true') filter.showOnHomepage = true;
  const items = await Category.find(filter).sort({ displayOrder: 1, name: 1 });
  return items;
}
export async function getCategoryBySlug(slug: string) {
  const item = await Category.findOne({ slug: slug.toLowerCase() });
  if (!item) throw new AppError(404, 'Category not found');
  return item;
}
export async function createCategory(payload: any) {
  assertNoDataUrl(payload.image, 'Category image');
  const slug = slugifyText(payload.slug || payload.name);
  const exists = await Category.findOne({ slug });
  if (exists) throw new AppError(409, 'Category slug already exists');
  return Category.create({ ...payload, slug, name: payload.name.trim() });
}
export async function updateCategory(id: string, payload: any) {
  const _id = asObjectId(id, 'category id');
  assertNoDataUrl(payload.image, 'Category image');
  if (payload.slug) payload.slug = slugifyText(payload.slug);
  if (payload.name) payload.name = payload.name.trim();
  const item = await Category.findByIdAndUpdate(_id, payload, { new: true, runValidators: true });
  if (!item) throw new AppError(404, 'Category not found');
  return item;
}
export async function deleteCategory(id: string) {
  const _id = asObjectId(id, 'category id');
  const item = await Category.findByIdAndDelete(_id);
  if (!item) throw new AppError(404, 'Category not found');
  return { deleted: true };
}
