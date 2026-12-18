const DB_NAME = 'zevrano_public_cache';
const DB_VERSION = 1;
const STORE_NAME = 'resources';

export const PUBLIC_CACHE_KEYS = {
  products: 'public:products',
  categories: 'public:categories',
  collections: 'public:collections',
  reviews: 'public:reviews',
  sizeGuides: 'public:size_guides',
  homepageSections: 'public:homepage_sections',
  banners: 'public:banners',
  fabrics: 'public:fabrics',
  fabricsBranding: 'public:fabrics_branding',
  navItems: 'public:nav_items',
  footerColumns: 'public:footer_columns',
  settings: 'public:settings',
} as const;

export type PublicCacheKey = (typeof PUBLIC_CACHE_KEYS)[keyof typeof PUBLIC_CACHE_KEYS];

interface CacheEntry<T> {
  key: string;
  data: T;
  savedAt: number;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 1000 * 60 * 30; // 30 minutes fresh window; stale data still usable offline

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

export interface CacheReadResult<T> {
  data: T;
  savedAt: number;
  isStale: boolean;
}

export async function readPublicCache<T>(key: PublicCacheKey): Promise<CacheReadResult<T> | null> {
  const db = await openCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const entry = req.result as CacheEntry<T> | undefined;
        if (!entry || entry.data === undefined || entry.data === null) {
          resolve(null);
          return;
        }
        resolve({
          data: entry.data,
          savedAt: entry.savedAt,
          isStale: Date.now() > entry.expiresAt,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writePublicCache<T>(
  key: PublicCacheKey,
  data: T,
  ttlMs = DEFAULT_TTL_MS
): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const now = Date.now();
      const entry: CacheEntry<T> = {
        key,
        data,
        savedAt: now,
        expiresAt: now + ttlMs,
      };
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function invalidatePublicCache(keys: PublicCacheKey[]): Promise<void> {
  const db = await openCacheDb();
  if (!db || keys.length === 0) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const k of keys) {
        store.delete(k);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllPublicCache(): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
