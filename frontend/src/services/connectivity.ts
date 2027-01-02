import { api, API_BASE, isServiceUnavailableError } from './api';
import { useConnectivityStore } from '../store/useConnectivityStore';

let probeInFlight: Promise<boolean> | null = null;
let failureCheckScheduled = false;
let lastHealthProbeAt = 0;
const HEALTH_PROBE_COOLDOWN_MS = 2500;

/**
 * Confirms database/API availability using the backend's DB-aware health
 * endpoint (200 connected, 503 disconnected). Uses fetch directly so health
 * checks never re-enter the axios outage interceptor below.
 */
export function checkBackendHealth(): Promise<boolean> {
  if (probeInFlight) return probeInFlight;
  lastHealthProbeAt = Date.now();
  probeInFlight = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    // Allow slightly more than MongoDB's 10s serverSelectionTimeoutMS so slow
    // cold starts resolve as connected instead of falsely flagging an outage.
    const timer = controller ? window.setTimeout(() => controller.abort(), 11000) : null;
    try {
      const response = await fetch(`${API_BASE}/health`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response.ok) return false;
      const payload = await response.json();
      return Boolean(payload && (payload.ok === true || payload.database === 'connected'));
    } catch {
      return false;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
      probeInFlight = null;
    }
  })();
  return probeInFlight;
}

function handleCriticalApiFailure() {
  if (failureCheckScheduled || probeInFlight) return;
  if (useConnectivityStore.getState().serviceUnavailable) return;
  if (Date.now() - lastHealthProbeAt < HEALTH_PROBE_COOLDOWN_MS) return;

  failureCheckScheduled = true;
  void checkBackendHealth()
    .then((healthy) => {
      if (!healthy) useConnectivityStore.getState().setServiceUnavailable(true);
    })
    .finally(() => {
      failureCheckScheduled = false;
    });
}

// Any successful API response proves the storefront backend is reachable again.
api.interceptors.response.use(
  (response) => {
    if (response.status < 500) {
      lastHealthProbeAt = 0;
      useConnectivityStore.getState().setServiceUnavailable(false);
    }
    return response;
  },
  (error) => {
    if (isServiceUnavailableError(error)) handleCriticalApiFailure();
    return Promise.reject(error);
  }
);
