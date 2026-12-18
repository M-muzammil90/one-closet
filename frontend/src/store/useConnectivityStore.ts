import { create } from 'zustand';

interface ConnectivityState {
  isOnline: boolean;
  noticeDismissed: boolean;
  lastSyncedAt: number | null;
  setOnline: (online: boolean) => void;
  dismissNotice: () => void;
  resetNotice: () => void;
  markSynced: () => void;
}

export const useConnectivityStore = create<ConnectivityState>((set) => ({
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  noticeDismissed: false,
  lastSyncedAt: null,
  setOnline: (online) =>
    set({
      isOnline: online,
      noticeDismissed: false,
    }),
  dismissNotice: () => set({ noticeDismissed: true }),
  resetNotice: () => set({ noticeDismissed: false }),
  markSynced: () => set({ lastSyncedAt: Date.now() }),
}));
