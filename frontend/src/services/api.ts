import axios from 'axios';

function resolveApiBase(): string {
  let raw = String(import.meta.env?.VITE_API_URL || '').trim().replace(/\/+$/, '');
  const hostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  const isZavrenoProductionSite = hostname === 'zavrenowears.com'
    || hostname === 'www.zavrenowears.com'
    || hostname.endsWith('.vercel.app');

  // Keep browser auth cookies first-party on the production storefront. Vercel
  // proxies /api through the frontend domain to the backend deployment.
  if (isZavrenoProductionSite) return '/api/v1';

  const isProdBrowser =
    !import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  // Never allow a localhost API URL to leak into a live non-localhost deployment
  if (isProdBrowser && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(raw)) {
    raw = '';
  }

  if (raw) {
    if (/^https?:\/\//i.test(raw) && !/\/api\/v1$/i.test(raw)) {
      return `${raw.replace(/\/api$/i, '')}/api/v1`;
    }
    return raw;
  }

  return import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1';
}

export const API_BASE = resolveApiBase();

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let accessToken: string | null = null;
export function setAccessToken(token: string | null) { accessToken = token; }
export function getAccessToken() { return accessToken; }

type SessionExpiredHandler = (info: { code?: string; message?: string }) => void;
let sessionExpiredHandler: SessionExpiredHandler | null = null;
export function registerSessionExpiredHandler(handler: SessionExpiredHandler | null) {
  sessionExpiredHandler = handler;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (typeof localStorage !== 'undefined') {
    let cartToken =
      localStorage.getItem('zevrano_cart_token') ||
      localStorage.getItem('muzave_cart_token');
    if (!cartToken) {
      cartToken = `cart_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('zevrano_cart_token', cartToken);
    }
    config.headers = config.headers || {};
    (config.headers as any)['x-cart-token'] = cartToken;
  }
  return config;
});

let refreshing: Promise<string | null> | null = null;
export async function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = api.post('/auth/refresh', {}, { withCredentials: true })
      .then((res) => {
        const token = res.data?.data?.accessToken || null;
        setAccessToken(token);
        return token;
      })
      .catch((err) => {
        setAccessToken(null);
        const code = err?.response?.data?.error?.code;
        const message = err?.response?.data?.error?.message;
        if (code === 'ADMIN_SESSION_IDLE_EXPIRED') {
          sessionExpiredHandler?.({ code, message });
        }
        return null;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

api.interceptors.response.use(
  (r) => {
    if (typeof r.data === 'string' && r.data.trim()) {
      try {
        r.data = JSON.parse(r.data);
      } catch {
        throw new Error('Invalid JSON response from server.');
      }
    }
    return r;
  },
  async (error) => {
    const original = error.config;
    const status = error?.response?.status;
    const code = error?.response?.data?.error?.code;
    const message = error?.response?.data?.error?.message;

    if (status === 401 && code === 'ADMIN_SESSION_IDLE_EXPIRED') {
      setAccessToken(null);
      sessionExpiredHandler?.({ code, message });
      return Promise.reject(error);
    }

    const url = String(original?.url || '');
    const needsAuthRefresh =
      status === 401 ||
      (status === 403 && code === 'CSRF_REQUIRED' && !accessToken);
    if (
      needsAuthRefresh &&
      original &&
      !original._retry &&
      !url.includes('/auth/refresh') &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/logout')
    ) {
      original._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  }
);

export function isServiceUnavailableError(err: any): boolean {
  if (!err) return false;
  if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError' || err.name === 'AbortError') {
    return false;
  }
  // The response interceptor raises this when a proxy/HTML fallback replaces JSON.
  if (err.message === 'Invalid JSON response from server.') return true;
  const status = err?.response?.status;
  if (typeof status === 'number') {
    return status === 408 || status === 500 || status === 502 || status === 503 || status === 504;
  }
  // No HTTP response: network down, connection refused, or request timeout.
  return true;
}

export function isRetryableError(err: any): boolean {
  if (!err) return false;
  if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError' || err.name === 'AbortError') {
    return false;
  }
  const status = err?.response?.status;
  if (typeof status === 'number') {
    // Never treat 304 Not Modified or 4xx (except 408/429) as retryable errors
    if (status < 400) return false;
    return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
  }
  // Network down / connection refused / timeout -> retryable unless browser is offline
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function parseRetryAfterMs(err: any): number | null {
  const raw = err?.response?.headers?.['retry-after'] ?? err?.response?.headers?.['Retry-After'];
  if (raw === undefined || raw === null || raw === '') return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  const dateMs = Date.parse(String(raw));
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

export function computeRetryDelayMs(attempt: number, baseDelayMs: number, err: any): number | null {
  const status = err?.response?.status;
  const jitter = Math.floor(Math.random() * 250);
  if (status === 429) {
    const retryAfterMs = parseRetryAfterMs(err);
    // Avoid hanging the UI on long rate-limit windows (> 15s)
    if (retryAfterMs !== null && retryAfterMs > 15000) return null;
    // Never immediately retry 429 responses: enforce at least 2000ms + jitter
    const backoff = Math.max(2000, baseDelayMs * Math.pow(2, attempt + 1));
    return Math.max(backoff, retryAfterMs ?? 0) + jitter;
  }
  return baseDelayMs * Math.pow(2, attempt) + jitter;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { retries?: number; baseDelayMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  const retries = opts.retries ?? 2;
  const baseDelayMs = opts.baseDelayMs ?? 550;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (opts.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= retries || !isRetryableError(err)) {
        throw err;
      }
      const delay = computeRetryDelayMs(attempt, baseDelayMs, err);
      if (delay === null) {
        throw err;
      }
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          opts.signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delay);
        const onAbort = () => {
          window.clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        opts.signal?.addEventListener('abort', onAbort, { once: true });
      });
    }
  }
  throw lastError;
}

export function getErrorMessage(err: any, fallback = 'Some content is temporarily unavailable.') {
  const details = err?.response?.data?.error?.details;
  if (details?.fieldErrors) {
    const firstField = Object.values(details.fieldErrors).flat().find(Boolean);
    if (typeof firstField === 'string') return firstField;
  }
  const raw = err?.response?.data?.error?.message || err?.message;
  if (!raw || typeof raw !== 'string') return fallback;
  if (/ECONNREFUSED|Network Error|timeout of|Invalid JSON/i.test(raw)) {
    return fallback;
  }
  return raw;
}
