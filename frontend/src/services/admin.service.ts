import { api } from './api';

export const adminApi = {
  async listOrders(params: Record<string, any> = {}) { return (await api.get('/admin/orders', { params })).data.data.items || []; },
  async getOrder(id: string) { return (await api.get(`/admin/orders/${id}`)).data.data.item; },
  async updateOrderStatus(id: string, payload: { status: string; note?: string; courierName?: string; trackingNumber?: string }) { return (await api.patch(`/admin/orders/${id}/status`, payload)).data.data.item; },
  async deleteOrder(id: string) { return (await api.delete(`/admin/orders/${id}`)).data.data; },
  async getDashboard() { return (await api.get('/admin/dashboard')).data.data; },
  async getCustomers(params: Record<string, any> = {}) {
    const first = (await api.get('/admin/customers', { params: { ...params, page: 1, limit: 200 } })).data.data;
    const pages = Math.max(1, Number(first.pages) || 1);
    if (pages === 1) return first.items || [];
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, index) =>
      api.get('/admin/customers', { params: { ...params, page: index + 2, limit: 200 } })
    ));
    return [...(first.items || []), ...rest.flatMap((response) => response.data.data.items || [])];
  },
  async getCustomerDetail(id: string) { return (await api.get(`/admin/customers/${id}`)).data.data as { item: any; orders: any[] }; },
  async updateCustomer(id: string, payload: { accountStatus?: string; notes?: string; role?: 'customer' | 'admin' }) { return (await api.patch(`/admin/customers/${id}`, payload)).data.data.item; },
  async deleteCustomer(id: string) { return (await api.delete(`/admin/customers/${id}`)).data.data; },
  async getInventory() { return (await api.get('/admin/inventory')).data.data.items || []; },
  async listProducts(params: Record<string, any> = {}) { return (await api.get('/products', { params: { ...params, admin: 'true', limit: params.limit || 200 } })).data.data; },
  async createProduct(payload: any) { return (await api.post('/products', payload)).data.data.item; },
  async updateProduct(id: string, payload: any) { return (await api.patch(`/products/${id}`, payload)).data.data.item; },
  async updateVariantStock(productId: string, variantId: string, stock: number) { return (await api.patch(`/products/${productId}/variants/${variantId}/stock`, { stock })).data.data.item; },
  async updateProductInventoryStock(productId: string, stock: number, reason?: string) { return (await api.patch(`/products/${productId}/inventory-stock`, { stock, reason })).data.data.item; },
  async deleteProduct(id: string) { return (await api.delete(`/products/${id}`)).data.data; },
  async getProductByIdOrSlug(id: string) { return (await api.get(`/products/id/${id}`)).data.data.item; },
  async createCategory(payload: any) { return (await api.post('/categories', payload)).data.data.item; },
  async updateCategory(id: string, payload: any) { return (await api.patch(`/categories/${id}`, payload)).data.data.item; },
  async deleteCategory(id: string) { return (await api.delete(`/categories/${id}`)).data.data; },
  async listMedia() { return (await api.get('/media')).data.data.items || []; },
  async listReviews() { return (await api.get('/reviews/admin/all')).data.data.items || []; },
  async updateReviewStatus(id: string, status: string) { return (await api.patch(`/reviews/${id}/status`, { status })).data.data.item; },
  async deleteReview(id: string) { return (await api.delete(`/reviews/${id}`)).data.data; },
  async listCoupons() { return (await api.get('/coupons')).data.data.items || []; },
  async createCoupon(payload: any) { return (await api.post('/coupons', payload)).data.data.item; },
  async updateCoupon(id: string, payload: any) { return (await api.patch(`/coupons/${id}`, payload)).data.data.item; },
  async deleteCoupon(id: string) { return (await api.delete(`/coupons/${id}`)).data.data; },
  async listBanners() { return (await api.get('/cms/banners?all=true')).data.data.items || []; },
  async createBanner(payload: any) { return (await api.post('/cms/banners', payload)).data.data.item; },
  async updateBanner(id: string, payload: any) { return (await api.patch(`/cms/banners/${id}`, payload)).data.data.item; },
  async deleteBanner(id: string) { return (await api.delete(`/cms/banners/${id}`)).data.data; },
  async getSettings() { return (await api.get('/cms/settings')).data.data.item; },
  async updateSettings(payload: any) { return (await api.put('/cms/settings', payload)).data.data.item; },
  async getNavigation() { return (await api.get('/cms/navigation?all=true')).data.data.items || []; },
  async saveNavigation(items: any[]) { return (await api.put('/cms/navigation', { items })).data.data.items || []; },
  async getFooter() { return (await api.get('/cms/footer?all=true')).data.data.items || []; },
  async saveFooter(items: any[]) { return (await api.put('/cms/footer', { items })).data.data.items || []; },
  async listCollections() { return (await api.get('/collections?all=true')).data.data.items || []; },
  async createCollection(payload: any) { return (await api.post('/collections', payload)).data.data.item; },
  async updateCollection(id: string, payload: any) { return (await api.patch(`/collections/${id}`, payload)).data.data.item; },
  async deleteCollection(id: string) { return (await api.delete(`/collections/${id}`)).data.data; },
  async listFabrics() { return (await api.get('/fabrics?all=true')).data.data.items || []; },
  async createFabric(payload: any) { return (await api.post('/fabrics', payload)).data.data.item; },
  async updateFabric(id: string, payload: any) { return (await api.patch(`/fabrics/${id}`, payload)).data.data.item; },
  async deleteFabric(id: string) { return (await api.delete(`/fabrics/${id}`)).data.data; },
  async listSizeGuides() { return (await api.get('/size-guides?all=true')).data.data.items || []; },
  async createSizeGuide(payload: any) { return (await api.post('/size-guides', payload)).data.data.item; },
  async updateSizeGuide(id: string, payload: any) { return (await api.patch(`/size-guides/${id}`, payload)).data.data.item; },
  async deleteSizeGuide(id: string) { return (await api.delete(`/size-guides/${id}`)).data.data; },
  async getHomepage() { return (await api.get('/cms/homepage?all=true')).data.data.items || []; },
  async saveHomepage(sections: any[]) { return (await api.put('/cms/homepage', { sections })).data.data.items || []; },
};
