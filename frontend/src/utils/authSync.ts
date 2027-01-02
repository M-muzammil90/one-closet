export const DEFAULT_ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const ADMIN_ACTIVITY_THROTTLE_MS = 60 * 1000;
export const ADMIN_IDLE_EXPIRED_MESSAGE =
  'Your admin session expired due to inactivity. Please sign in again.';

const AUTH_CHANNEL_NAME = 'zavreno_auth_sync';
const AUTH_STORAGE_EVENT_KEY = 'zavreno_auth_event';

export type AuthSyncEventType = 'LOGOUT' | 'ADMIN_IDLE_EXPIRED' | 'ADMIN_ACTIVITY';

export interface AuthSyncMessage {
  type: AuthSyncEventType;
  ts: number;
  tabId: string;
  role?: 'admin' | 'customer';
}

const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  }
  return sharedChannel;
}

export function broadcastAuthEvent(
  type: AuthSyncEventType,
  role?: 'admin' | 'customer'
): void {
  const payload: AuthSyncMessage = { type, ts: Date.now(), tabId: TAB_ID, role };
  try {
    getChannel()?.postMessage(payload);
  } catch {
    // Ignore channel errors in restricted environments
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTH_STORAGE_EVENT_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore storage errors (e.g. private mode quota)
  }
}

export function subscribeAuthEvents(
  handler: (msg: AuthSyncMessage) => void
): () => void {
  const onMessage = (ev: MessageEvent<AuthSyncMessage>) => {
    const data = ev?.data;
    if (!data || data.tabId === TAB_ID || !data.type) return;
    handler(data);
  };

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== AUTH_STORAGE_EVENT_KEY || !ev.newValue) return;
    try {
      const data = JSON.parse(ev.newValue) as AuthSyncMessage;
      if (!data || data.tabId === TAB_ID || !data.type) return;
      handler(data);
    } catch {
      // Ignore malformed storage payload
    }
  };

  const channel = getChannel();
  channel?.addEventListener('message', onMessage);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    channel?.removeEventListener('message', onMessage);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export interface AdminIdleTrackerOptions {
  timeoutMs?: number;
  syncIntervalMs?: number;
  onSyncActivity: () => void | Promise<void>;
  onExpire: () => void | Promise<void>;
  isDocumentHidden?: () => boolean;
  addListener?: (type: string, fn: EventListenerOrEventListenerObject, opts?: AddEventListenerOptions) => void;
  removeListener?: (type: string, fn: EventListenerOrEventListenerObject) => void;
  now?: () => number;
}

const INTERACTION_EVENTS = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'pointerdown',
] as const;

export function createAdminIdleTracker(options: AdminIdleTrackerOptions) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_ADMIN_IDLE_TIMEOUT_MS;
  const syncIntervalMs = Math.min(
    options.syncIntervalMs ?? ADMIN_ACTIVITY_THROTTLE_MS,
    Math.max(1000, Math.floor(timeoutMs / 2))
  );
  const now = options.now ?? (() => Date.now());
  const isHidden =
    options.isDocumentHidden ??
    (() => typeof document !== 'undefined' && document.visibilityState === 'hidden');
  const addListener =
    options.addListener ??
    ((type, fn, opts) => {
      if (typeof window !== 'undefined') {
        const target = type === 'visibilitychange' && typeof document !== 'undefined' ? document : window;
        target.addEventListener(type, fn, opts);
      }
    });
  const removeListener =
    options.removeListener ??
    ((type, fn) => {
      if (typeof window !== 'undefined') {
        const target = type === 'visibilitychange' && typeof document !== 'undefined' ? document : window;
        target.removeEventListener(type, fn);
      }
    });

  let lastActivityAt = now();
  let lastSyncAt = lastActivityAt;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let expired = false;

  const clearTimer = () => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  };

  const triggerExpire = () => {
    if (stopped || expired) return;
    expired = true;
    clearTimer();
    void options.onExpire();
  };

  const scheduleTimer = () => {
    clearTimer();
    if (stopped || expired) return;
    const remaining = Math.max(0, timeoutMs - (now() - lastActivityAt));
    if (remaining === 0) {
      triggerExpire();
      return;
    }
    idleTimer = setTimeout(() => {
      if (now() - lastActivityAt >= timeoutMs) {
        triggerExpire();
      } else {
        scheduleTimer();
      }
    }, remaining);
  };

  const recordInteraction = (syncRemote = true) => {
    if (stopped || expired || isHidden()) return;
    const current = now();
    if (current - lastActivityAt >= timeoutMs) {
      triggerExpire();
      return;
    }
    lastActivityAt = current;
    scheduleTimer();
    if (syncRemote && current - lastSyncAt >= syncIntervalMs) {
      lastSyncAt = current;
      broadcastAuthEvent('ADMIN_ACTIVITY', 'admin');
      void options.onSyncActivity();
    }
  };

  const handleInteraction = () => recordInteraction(true);

  const handleVisibilityChange = () => {
    if (stopped || expired || isHidden()) return;
    if (now() - lastActivityAt >= timeoutMs) {
      triggerExpire();
    } else {
      scheduleTimer();
    }
  };

  const syncFromExternalTab = (ts: number) => {
    if (stopped || expired) return;
    if (ts > lastActivityAt) {
      lastActivityAt = ts;
      scheduleTimer();
    }
  };

  const start = () => {
    stopped = false;
    expired = false;
    lastActivityAt = now();
    lastSyncAt = lastActivityAt;
    for (const eventName of INTERACTION_EVENTS) {
      addListener(eventName, handleInteraction, { passive: true });
    }
    addListener('visibilitychange', handleVisibilityChange);
    scheduleTimer();
  };

  const stop = () => {
    stopped = true;
    clearTimer();
    for (const eventName of INTERACTION_EVENTS) {
      removeListener(eventName, handleInteraction);
    }
    removeListener('visibilitychange', handleVisibilityChange);
  };

  return {
    start,
    stop,
    syncFromExternalTab,
    getLastActivityAt: () => lastActivityAt,
  };
}
