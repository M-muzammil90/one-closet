import { api } from './api';

type ReqOpts = { signal?: AbortSignal };

export async function getProducts(params: Record<string, string> = {}, opts?: ReqOpts) {
  const res = await api.get('/products', { params, signal: opts?.signal });
  return res.data.data as { items: any[]; total: number; page: number; limit: number; pages: number };
}
export async function getProduct(slug: string, opts?: ReqOpts) {
  const res = await api.get(`/products/${slug}`, { signal: opts?.signal });
  return res.data.data.item as any;
}
export async function getCategories(opts?: ReqOpts) {
  const res = await api.get('/categories', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getCollections(opts?: ReqOpts) {
  const res = await api.get('/collections', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getBanners(opts?: ReqOpts) {
  const res = await api.get('/cms/banners', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getHomepage(opts?: ReqOpts) {
  const res = await api.get('/cms/homepage', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getSettings(opts?: ReqOpts) {
  const res = await api.get('/cms/settings', { signal: opts?.signal });
  return res.data.data.item as any;
}
export async function getNavigation(opts?: ReqOpts) {
  const res = await api.get('/cms/navigation', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getFooter(opts?: ReqOpts) {
  const res = await api.get('/cms/footer', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getFabrics(opts?: ReqOpts) {
  const res = await api.get('/fabrics', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getSizeGuides(opts?: ReqOpts) {
  const res = await api.get('/size-guides', { signal: opts?.signal });
  return res.data.data.items as any[];
}
export async function getReviews(productId?: string, opts?: ReqOpts) {
  const res = await api.get('/reviews', {
    params: productId ? { productId } : {},
    signal: opts?.signal,
  });
  return res.data.data.items as any[];
}
export async function submitReview(payload: { productId: string; rating: number; title?: string; comment: string }) {
  const res = await api.post('/reviews', payload);
  return res.data.data.item as any;
}
export async function submitContactMessage(payload: { name: string; email: string; subject?: string; message: string }) {
  const res = await api.post('/contact', payload);
  return res.data.data;
}
export async function validateCoupon(code: string, subtotal: number) {
  const res = await api.post('/coupons/validate', { code, subtotal });
  return res.data.data as { valid: boolean; reason?: string; discountAmount?: number; coupon?: any };
}
