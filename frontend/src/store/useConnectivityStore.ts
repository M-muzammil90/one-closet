import { create } from 'zustand';

interface ConnectivityState {
  isOnline: boolean;
  noticeDismissed: boolean;
  lastSyncedAt: number | null;
  serviceUnavailable: boolean;
  setOnline: (online: boolean) => void;
  setServiceUnavailable: (unavailable: boolean) => void;
  dismissNotice: () => void;
  resetNotice: () => void;
  markSynced: () => void;
}

export const useConnectivityStore = create<ConnectivityState>((set) => ({
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  noticeDismissed: false,
  lastSyncedAt: null,
  serviceUnavailable: false,
  setOnline: (online) =>
    set({
      isOnline: online,
      noticeDismissed: false,
      // Browser-level disconnects share the same recovery flow; the overlay
      // stays visible until the backend health check confirms recovery.
      ...(online ? {} : { serviceUnavailable: true }),
    }),
  setServiceUnavailable: (serviceUnavailable) => set({ serviceUnavailable }),
  dismissNotice: () => set({ noticeDismissed: true }),
  resetNotice: () => set({ noticeDismissed: false }),
  markSynced: () => set({ lastSyncedAt: Date.now() }),
}));
