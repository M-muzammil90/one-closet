import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_IDLE_EXPIRED_MESSAGE,
  broadcastAuthEvent,
  createAdminIdleTracker,
  DEFAULT_ADMIN_IDLE_TIMEOUT_MS,
  subscribeAuthEvents,
} from './authSync.ts';

describe('Admin idle tracker & multi-tab auth synchronization', () => {
  it('defaults idle timeout to 30 minutes (1800000ms) and expires after 30m of inactivity', () => {
    assert.equal(DEFAULT_ADMIN_IDLE_TIMEOUT_MS, 30 * 60 * 1000);
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
      const listeners = new Map<string, Set<() => void>>();
      let expiredCount = 0;
      let syncCount = 0;

      const tracker = createAdminIdleTracker({
        onSyncActivity: () => { syncCount += 1; },
        onExpire: () => { expiredCount += 1; },
        isDocumentHidden: () => false,
        addListener: (type, fn) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn as () => void);
        },
        removeListener: (type, fn) => {
          listeners.get(type)?.delete(fn as () => void);
        },
      });

      tracker.start();
      assert.equal(expiredCount, 0);

      // 29 minutes: still active
      mock.timers.tick(29 * 60 * 1000);
      assert.equal(expiredCount, 0);

      // 1 more minute (30 minutes total): expires
      mock.timers.tick(60 * 1000);
      assert.equal(expiredCount, 1);
      assert.equal(syncCount, 0);

      tracker.stop();
      assert.equal(listeners.get('mousemove')?.size ?? 0, 0);
      assert.equal(listeners.get('visibilitychange')?.size ?? 0, 0);
    } finally {
      mock.timers.reset();
    }
  });

  it('genuine user activity resets the 30-minute timer and throttles backend activity sync', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
      const listeners = new Map<string, Set<() => void>>();
      let expiredCount = 0;
      let syncCount = 0;

      const tracker = createAdminIdleTracker({
        timeoutMs: 30 * 60 * 1000,
        syncIntervalMs: 60 * 1000,
        onSyncActivity: () => { syncCount += 1; },
        onExpire: () => { expiredCount += 1; },
        isDocumentHidden: () => false,
        addListener: (type, fn) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn as () => void);
        },
        removeListener: (type, fn) => {
          listeners.get(type)?.delete(fn as () => void);
        },
      });

      tracker.start();

      // Advance 20 minutes, then fire rapid mousemove events
      mock.timers.tick(20 * 60 * 1000);
      for (let i = 0; i < 10; i++) {
        listeners.get('mousemove')?.forEach((fn) => fn());
      }
      // Throttled to 1 sync call
      assert.equal(syncCount, 1);
      assert.equal(expiredCount, 0);

      // Another 20 minutes (40m since start, only 20m since interaction): still active!
      mock.timers.tick(20 * 60 * 1000);
      assert.equal(expiredCount, 0);

      // Final 10 minutes without interaction (30m since last activity): expires
      mock.timers.tick(10 * 60 * 1000);
      assert.equal(expiredCount, 1);

      tracker.stop();
    } finally {
      mock.timers.reset();
    }
  });

  it('ignores events when tab is hidden (background polling / hidden tab does not reset timer)', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
      const listeners = new Map<string, Set<() => void>>();
      let hidden = true;
      let expiredCount = 0;
      let syncCount = 0;

      const tracker = createAdminIdleTracker({
        timeoutMs: 30 * 60 * 1000,
        onSyncActivity: () => { syncCount += 1; },
        onExpire: () => { expiredCount += 1; },
        isDocumentHidden: () => hidden,
        addListener: (type, fn) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn as () => void);
        },
        removeListener: (type, fn) => {
          listeners.get(type)?.delete(fn as () => void);
        },
      });

      tracker.start();
      mock.timers.tick(25 * 60 * 1000);
      listeners.get('mousemove')?.forEach((fn) => fn());
      assert.equal(syncCount, 0);

      // Remaining 5 minutes expire because hidden events were ignored
      mock.timers.tick(5 * 60 * 1000);
      assert.equal(expiredCount, 1);
      tracker.stop();
    } finally {
      mock.timers.reset();
    }
  });

  it('cleans up all listeners and timers on stop() and synchronizes cross-tab events safely', () => {
    const listeners = new Map<string, Set<() => void>>();
    const tracker = createAdminIdleTracker({
      onSyncActivity: () => {},
      onExpire: () => {},
      isDocumentHidden: () => false,
      addListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn as () => void);
      },
      removeListener: (type, fn) => {
        listeners.get(type)?.delete(fn as () => void);
      },
    });

    tracker.start();
    assert.ok((listeners.get('keydown')?.size ?? 0) === 1);
    tracker.stop();
    for (const set of listeners.values()) {
      assert.equal(set.size, 0);
    }

    assert.equal(
      ADMIN_IDLE_EXPIRED_MESSAGE,
      'Your admin session expired due to inactivity. Please sign in again.'
    );
    const unsub = subscribeAuthEvents(() => {});
    broadcastAuthEvent('LOGOUT', 'customer');
    unsub();
  });
});
