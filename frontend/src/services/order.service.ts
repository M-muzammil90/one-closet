import { api } from './api';

export async function createCheckoutIntent(payload: any) {
  const res = await api.post('/checkout/intent', payload, { timeout: 25000 });
  return res.data.data as { intentId: string; checkoutToken: string; expiresAt: string; pricing: any; items: any[]; email: string };
}
export async function sendCheckoutOtp(payload: { intentId: string; checkoutToken: string; email: string }) {
  const res = await api.post('/checkout/send-otp', payload, { timeout: 25000 });
  return res.data.data;
}
export async function verifyCheckoutOtp(payload: { intentId: string; checkoutToken: string; email: string; otp: string }) {
  const res = await api.post('/checkout/verify-otp', payload, { timeout: 25000 });
  return res.data.data as { order: any; alreadyPlaced: boolean };
}
export async function getCheckoutStatus(intentId: string, token: string) {
  const res = await api.get(`/checkout/status/${intentId}`, { params: { token } });
  return res.data.data as { status: string; order: any | null };
}
export async function trackOrder(orderNumber: string, phone: string) {
  const res = await api.get('/orders/track', { params: { orderNumber, phone } });
  return res.data.data.item as any;
}
export async function getMyOrder(id: string) {
  const res = await api.get(`/orders/my/${id}`);
  return res.data.data.item as any;
}
export async function getMyOrders() {
  const res = await api.get('/orders/my');
  return res.data.data as { items: any[] };
}
