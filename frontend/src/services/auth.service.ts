import { api } from '../services/api';

export type AuthUser = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'customer';
  emailVerified: boolean;
  phoneVerified?: boolean;
  accountStatus?: string;
  addresses?: any[];
};

export async function register(payload: { name: string; email: string; phone?: string; password: string }) {
  const res = await api.post('/auth/register', payload);
  return res.data.data as { message: string; email: string };
}
export async function verifyEmail(payload: { email: string; otp: string }) {
  const res = await api.post('/auth/verify-email', payload);
  return res.data.data;
}
export async function resendEmailOtp(email: string) {
  const res = await api.post('/auth/resend-email-otp', { email });
  return res.data.data;
}
export async function login(payload: { email: string; password: string }) {
  const res = await api.post('/auth/login', payload);
  return res.data.data as { user: AuthUser; accessToken: string };
}
export async function logout() { await api.post('/auth/logout'); }
export async function recordActivity() {
  const res = await api.post('/auth/activity');
  return res.data.data as { recorded: boolean; idleTimeoutMs: number | null; lastActivityAt?: string };
}
export async function me() {
  const res = await api.get('/auth/me');
  return res.data.data.user as AuthUser;
}
export async function forgotPassword(email: string) {
  const res = await api.post('/auth/forgot-password', { email });
  return res.data.data;
}
export async function resetPassword(payload: { email: string; token: string; password: string }) {
  const res = await api.post('/auth/reset-password', payload);
  return res.data.data;
}
