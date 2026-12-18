import { api } from './api';

export async function getCart() {
  const res = await api.get('/cart');
  return res.data.data.cart as any;
}
export async function addCartItem(payload: { productId: string; variantId?: string; color?: string; size?: string; quantity: number }) {
  const res = await api.post('/cart/items', payload);
  return res.data.data.cart as any;
}
export async function updateCartItem(id: string, quantity: number) {
  const res = await api.patch(`/cart/items/${id}`, { quantity });
  return res.data.data.cart as any;
}
export async function removeCartItem(id: string) {
  const res = await api.delete(`/cart/items/${id}`);
  return res.data.data.cart as any;
}
export async function clearCart() {
  const res = await api.delete('/cart');
  return res.data.data.cart as any;
}
export async function getWishlist() {
  const res = await api.get('/wishlist');
  return res.data.data.wishlist as any;
}
export async function addWishlist(productId: string) {
  const res = await api.post(`/wishlist/${productId}`);
  return res.data.data.wishlist as any;
}
export async function removeWishlist(productId: string) {
  const res = await api.delete(`/wishlist/${productId}`);
  return res.data.data.wishlist as any;
}
export async function clearWishlist() {
  const res = await api.delete('/wishlist');
  return res.data.data.wishlist as any;
}
