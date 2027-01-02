import { create } from 'zustand';
import type { Category, Collection, Coupon, Product, Review, SizeGuide } from '../types';
import { uid } from '../utils/format';
import { adminApi } from '../services/admin.service';
import { withRetry } from '../services/api';
import {
  getCategories,
  getCollections,
  getProducts,
  getReviews,
  getSizeGuides,
  submitReview,
} from '../services/catalog.service';
import { useConnectivityStore } from './useConnectivityStore';
import {
  PUBLIC_CACHE_KEYS,
  invalidatePublicCache,
  readPublicCache,
  writePublicCache,
} from '../utils/publicCache';

import {
  resolveCollectionStatus,
  type ResourceLoadStatus,
} from '../utils/loadingState';
export { resolveCollectionStatus, type ResourceLoadStatus };
export type CatalogResourceKey =
  | 'products'
  | 'categories'
  | 'collections'
  | 'reviews'
  | 'sizeGuides';

export function mapCategory(c: any): Category {
  return {
    id: String(c._id || c.id),
    name: c.name || '',
    slug: c.slug || '',
    description: c.description || '',
    image: c.image || '',
    imagePreset: c.imagePreset || 'center',
    parentId: c.parentCategory ? String(c.parentCategory?._id || c.parentCategory) : null,
    department: c.department || 'unisex',
    enabled: c.active !== false,
    archived: Boolean(c.archived),
    showInNav: c.showInNavigation !== false,
    showOnHomepage: Boolean(c.showOnHomepage),
    displayOrder: Number(c.displayOrder || 0),
  } as Category;
}

export function mapProduct(p: any): Product {
  return {
    id: String(p._id || p.id),
    title: p.title || '',
    slug: p.slug || '',
    description: p.description || '',
    details: p.details || [],
    care: p.care || [],
    fabric: p.fabric || '',
    fit: p.fit || '',
    garmentType: p.garmentType || 'tshirt',
    categoryId: String(p.category?._id || p.category || ''),
    department: p.department || 'unisex',
    price: Number(p.price || 0),
    salePrice: p.salePrice ?? undefined,
    discountType: p.discountType ?? null,
    discountValue: p.discountValue ?? null,
    discountActive: Boolean(p.discountActive),
    effectivePrice: typeof p.effectivePrice === 'number' ? Number(p.effectivePrice) : undefined,
    discountPercent: typeof p.discountPercent === 'number' ? Number(p.discountPercent) : undefined,
    isOnSale: typeof p.isOnSale === 'boolean' ? p.isOnSale : undefined,
    images: (p.images || []).map((i: any) => ({
      url: i.url || '',
      alt: i.alt || '',
      publicId: i.publicId || '',
      preset: i.preset || 'center',
      tone: i.tone,
    })),
    colors: p.colors || [],
    sizes: p.sizes || [],
    variants: (p.variants || []).map((v: any) => ({
      id: String(v._id || v.id || uid('var')),
      color: v.color || '',
      size: v.size || 'M',
      sku: v.sku || '',
      stock: Number(v.stock || 0),
      price: v.price == null ? null : Number(v.price),
      salePrice: v.salePrice == null ? null : Number(v.salePrice),
    })),
    skuPrefix: p.sku || p.skuPrefix || '',
    status: p.status || 'draft',
    featured: Boolean(p.featured),
    newArrival: Boolean(p.newArrival),
    displayOrder: Number(p.displayOrder || 0),
    sizeGuideId: p.sizeGuideId ? String(p.sizeGuideId) : undefined,
    seo: p.seo ? { title: p.seo.title || '', description: p.seo.description || '' } : undefined,
    createdAt: p.createdAt ? String(p.createdAt).slice(0, 10) : '',
  } as Product;
}

export function mapCollection(c: any): Collection {
  return {
    id: String(c._id || c.id),
    title: c.title || c.name || '',
    slug: c.slug || '',
    subtitle: c.subtitle || '',
    description: c.description || '',
    image: c.image || '',
    imagePreset: c.imagePreset || 'center',
    productIds: (c.productIds || c.products || []).map((x: any) => String(x?._id || x)),
    featured: Boolean(c.featured),
    visible: c.visible !== false && c.active !== false,
    displayOrder: Number(c.displayOrder || 0),
  } as Collection;
}

function serializeCategoryPayload(input: Record<string, any>) {
  const fields: Record<string, string> = {
    name: 'name',
    slug: 'slug',
    description: 'description',
    image: 'image',
    imagePublicId: 'imagePublicId',
    imagePreset: 'imagePreset',
    parentId: 'parentCategory',
    department: 'department',
    enabled: 'active',
    archived: 'archived',
    showInNav: 'showInNavigation',
    showOnHomepage: 'showOnHomepage',
    displayOrder: 'displayOrder',
  };
  const payload: Record<string, unknown> = {};
  for (const [source, target] of Object.entries(fields)) {
    if (input[source] !== undefined) payload[target] = input[source];
  }
  if (input.parentId === '') payload.parentCategory = null;
  return payload;
}

export function mapCoupon(c: any): Coupon {
  return {
    id: String(c._id || c.id),
    code: c.code || '',
    description: c.description || '',
    discountType: c.discountType || 'percentage',
    value: Number(c.discountValue ?? c.value ?? 0),
    minOrder: Number(c.minimumOrder ?? c.minOrder ?? 0),
    maxDiscount: c.maximumDiscount != null ? Number(c.maximumDiscount) : null,
    startDate: c.startDate ? String(c.startDate) : '',
    expiresAt: c.expiryDate ? String(c.expiryDate) : (c.expiresAt || ''),
    usageCount: Number(c.usageCount || 0),
    usageLimit: Number(c.usageLimit || 0),
    perUserUsageLimit: Number(c.perUserUsageLimit || 0),
    active: c.active !== false,
  } as Coupon;
}

export function mapReview(r: any): Review {
  const prod = r.product && typeof r.product === 'object' ? r.product : null;
  return {
    id: String(r._id || r.id),
    productId: String(prod?._id || r.product || ''),
    productTitle: prod?.title || '',
    productSlug: prod?.slug || '',
    productImage: prod?.images?.[0]?.url || '',
    customerName: r.user?.name || r.customerName || 'Customer',
    rating: Number(r.rating || 5),
    title: r.title || '',
    comment: r.comment || '',
    verifiedPurchase: Boolean(r.verifiedPurchase),
    status: (r.moderationStatus === 'approved' ? 'approved' : r.moderationStatus === 'rejected' ? 'hidden' : 'pending') as Review['status'],
    createdAt: r.createdAt ? String(r.createdAt).slice(0, 10) : '',
    isDemo: false,
  };
}

export function mapSizeGuide(g: any): SizeGuide {
  return {
    id: String(g._id || g.id),
    title: g.title || '',
    categorySlug: g.categorySlug || g.garmentType || '',
    fitNote: g.fitNote || g.notes || '',
    columns: g.columns || [],
    rows: g.rows || [],
  };
}

function serializeProductPayload(input: any) {
  const payload: any = { ...input };
  if (input.categoryId !== undefined) {
    payload.category = input.categoryId;
    delete payload.categoryId;
  }
  if (input.skuPrefix !== undefined) {
    payload.sku = input.skuPrefix;
    delete payload.skuPrefix;
  }
  if ('salePrice' in input) {
    payload.salePrice = input.salePrice === '' || input.salePrice === undefined || input.salePrice === null ? null : Number(input.salePrice);
  }
  if ('discountType' in input) {
    payload.discountType = input.discountType === '' || input.discountType === undefined ? null : input.discountType;
  }
  if ('discountValue' in input) {
    payload.discountValue = input.discountValue === '' || input.discountValue === undefined || input.discountValue === null ? null : Number(input.discountValue);
  }
  if ('discountActive' in input) {
    payload.discountActive = Boolean(input.discountActive);
  }
  if (Array.isArray(input.variants)) {
    payload.variants = input.variants.map((v: any) => {
      const copy: any = {
        size: v.size,
        color: v.color,
        sku: v.sku,
        stock: Math.max(0, Math.floor(Number(v.stock || 0))),
        price: v.price == null || v.price === '' ? null : Number(v.price),
        salePrice: v.salePrice == null || v.salePrice === '' ? null : Number(v.salePrice),
      };
      if (v.id && /^[a-f\d]{24}$/i.test(String(v.id))) {
        copy._id = v.id;
      }
      return copy;
    });
  }
  return payload;
}

interface CatalogState {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  coupons: Coupon[];
  reviews: Review[];
  sizeGuides: SizeGuide[];
  loading: boolean;
  initialized: boolean;
  cacheHydrated: boolean;
  resourceStatus: Record<CatalogResourceKey, ResourceLoadStatus>;
  hasCached: Record<CatalogResourceKey, boolean>;
  bootstrap: (opts?: { admin?: boolean; force?: boolean }) => Promise<void>;
  fetchProducts: (opts?: { admin?: boolean }) => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchCollections: () => Promise<void>;
  fetchReviews: (opts?: { admin?: boolean }) => Promise<void>;
  fetchSizeGuides: () => Promise<void>;
  addProduct: (input: any) => Promise<Product>;
  updateProduct: (id: string, patch: Partial<Product>) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  duplicateProduct: (id: string) => Promise<Product | null>;
  updateVariantStock: (productId: string, variantId: string, stock: number) => Promise<Product>;
  addCategory: (input: any) => Promise<Category>;
  updateCategory: (id: string, patch: Partial<Category>) => Promise<Category>;
  deleteCategory: (id: string) => Promise<{ deleted?: boolean; archived?: boolean; reason?: string }>;
  addCollection: (input: any) => Promise<Collection>;
  updateCollection: (id: string, patch: Partial<Collection>) => Promise<Collection>;
  deleteCollection: (id: string) => Promise<void>;
  addCoupon: (input: any) => Promise<Coupon>;
  updateCoupon: (id: string, patch: Partial<Coupon>) => Promise<Coupon>;
  deleteCoupon: (id: string) => Promise<void>;
  addReview: (input: { productId: string; rating: number; title?: string; comment: string }) => Promise<Review>;
  updateReviewStatus: (id: string, status: Review['status']) => Promise<Review>;
  deleteReview: (id: string) => Promise<void>;
  addSizeGuide: (input: any) => Promise<SizeGuide>;
  updateSizeGuide: (id: string, patch: Partial<SizeGuide>) => Promise<SizeGuide>;
  deleteSizeGuide: (id: string) => Promise<void>;
  resetCatalog: () => void;
}

const catalogControllers: Partial<Record<CatalogResourceKey, AbortController>> = {};
let catalogBootstrapPromise: Promise<void> | null = null;
let catalogBootstrapAdmin = false;

function nextSignal(key: CatalogResourceKey): AbortSignal {
  catalogControllers[key]?.abort();
  const controller = new AbortController();
  catalogControllers[key] = controller;
  return controller.signal;
}

const INITIAL_STATUS: Record<CatalogResourceKey, ResourceLoadStatus> = {
  products: 'idle',
  categories: 'idle',
  collections: 'idle',
  reviews: 'idle',
  sizeGuides: 'idle',
};

const INITIAL_CACHED: Record<CatalogResourceKey, boolean> = {
  products: false,
  categories: false,
  collections: false,
  reviews: false,
  sizeGuides: false,
};

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: [],
  categories: [],
  collections: [],
  coupons: [],
  reviews: [],
  sizeGuides: [],
  loading: false,
  initialized: false,
  cacheHydrated: false,
  resourceStatus: { ...INITIAL_STATUS },
  hasCached: { ...INITIAL_CACHED },

  fetchProducts: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    const signal = nextSignal('products');
    set((s) => ({
      resourceStatus: { ...s.resourceStatus, products: 'loading' },
    }));
    try {
      const pRes = await withRetry(
        () =>
          isAdmin
            ? adminApi.listProducts({ limit: 200 })
            : getProducts({ limit: '200' }, { signal }),
        { retries: 2, signal }
      );
      if (signal.aborted) return;
      const items = Array.isArray((pRes as any)?.items) ? (pRes as any).items : [];
      const mapped = items.map(mapProduct);
      set((s) => ({
        products: mapped,
        resourceStatus: { ...s.resourceStatus, products: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, products: mapped.length > 0 },
      }));
      useConnectivityStore.getState().markSynced();
      const publicOnly = mapped.filter((p: Product) => p.status === 'active');
      await writePublicCache(PUBLIC_CACHE_KEYS.products, publicOnly);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({
        resourceStatus: { ...s.resourceStatus, products: 'error' },
      }));
    }
  },

  fetchCategories: async () => {
    const signal = nextSignal('categories');
    set((s) => ({
      resourceStatus: { ...s.resourceStatus, categories: 'loading' },
    }));
    try {
      const cats = await withRetry(() => getCategories({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(cats)) return;
      const mapped = cats.map(mapCategory);
      set((s) => ({
        categories: mapped,
        resourceStatus: { ...s.resourceStatus, categories: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, categories: mapped.length > 0 },
      }));
      useConnectivityStore.getState().markSynced();
      const publicOnly = mapped.filter((c) => c.enabled && !c.archived);
      await writePublicCache(PUBLIC_CACHE_KEYS.categories, publicOnly);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({
        resourceStatus: { ...s.resourceStatus, categories: 'error' },
      }));
    }
  },

  fetchCollections: async () => {
    const signal = nextSignal('collections');
    set((s) => ({
      resourceStatus: { ...s.resourceStatus, collections: 'loading' },
    }));
    try {
      const cols = await withRetry(() => getCollections({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(cols)) return;
      const mapped = cols.map(mapCollection);
      set((s) => ({
        collections: mapped,
        resourceStatus: { ...s.resourceStatus, collections: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, collections: mapped.length > 0 },
      }));
      useConnectivityStore.getState().markSynced();
      await writePublicCache(
        PUBLIC_CACHE_KEYS.collections,
        mapped.filter((c) => c.visible)
      );
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({
        resourceStatus: { ...s.resourceStatus, collections: 'error' },
      }));
    }
  },

  fetchReviews: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    const signal = nextSignal('reviews');
    set((s) => ({
      resourceStatus: { ...s.resourceStatus, reviews: 'loading' },
    }));
    try {
      const revs = await withRetry(
        () => (isAdmin ? adminApi.listReviews() : getReviews(undefined, { signal })),
        { retries: 2, signal }
      );
      if (signal.aborted || !Array.isArray(revs)) return;
      const mapped = revs.map(mapReview);
      set((s) => ({
        reviews: mapped,
        resourceStatus: { ...s.resourceStatus, reviews: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, reviews: mapped.length > 0 },
      }));
      useConnectivityStore.getState().markSynced();
      await writePublicCache(
        PUBLIC_CACHE_KEYS.reviews,
        mapped.filter((r) => r.status === 'approved')
      );
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({
        resourceStatus: { ...s.resourceStatus, reviews: 'error' },
      }));
    }
  },

  fetchSizeGuides: async () => {
    const signal = nextSignal('sizeGuides');
    set((s) => ({
      resourceStatus: { ...s.resourceStatus, sizeGuides: 'loading' },
    }));
    try {
      const sgs = await withRetry(() => getSizeGuides({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(sgs)) return;
      const mapped = sgs.map(mapSizeGuide);
      set((s) => ({
        sizeGuides: mapped,
        resourceStatus: { ...s.resourceStatus, sizeGuides: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, sizeGuides: mapped.length > 0 },
      }));
      await writePublicCache(PUBLIC_CACHE_KEYS.sizeGuides, mapped);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({
        resourceStatus: { ...s.resourceStatus, sizeGuides: 'error' },
      }));
    }
  },

  bootstrap: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    if (catalogBootstrapPromise && (!isAdmin || catalogBootstrapAdmin) && !opts?.force) {
      return catalogBootstrapPromise;
    }
    catalogBootstrapAdmin = isAdmin;
    const run = (async () => {
      set({ loading: true });

    // Stale-while-revalidate: hydrate from IndexedDB cache before/while fetching
    if (!get().cacheHydrated && !isAdmin) {
      const [cProds, cCats, cCols, cRevs, cSgs] = await Promise.all([
        readPublicCache<Product[]>(PUBLIC_CACHE_KEYS.products),
        readPublicCache<Category[]>(PUBLIC_CACHE_KEYS.categories),
        readPublicCache<Collection[]>(PUBLIC_CACHE_KEYS.collections),
        readPublicCache<Review[]>(PUBLIC_CACHE_KEYS.reviews),
        readPublicCache<SizeGuide[]>(PUBLIC_CACHE_KEYS.sizeGuides),
      ]);

      const patch: Partial<CatalogState> = { cacheHydrated: true };
      const cachedFlags = { ...get().hasCached };
      if (cProds && Array.isArray(cProds.data) && get().products.length === 0) {
        patch.products = cProds.data;
        cachedFlags.products = cProds.data.length > 0;
      }
      if (cCats && Array.isArray(cCats.data) && get().categories.length === 0) {
        patch.categories = cCats.data;
        cachedFlags.categories = cCats.data.length > 0;
      }
      if (cCols && Array.isArray(cCols.data) && get().collections.length === 0) {
        patch.collections = cCols.data;
        cachedFlags.collections = cCols.data.length > 0;
      }
      if (cRevs && Array.isArray(cRevs.data) && get().reviews.length === 0) {
        patch.reviews = cRevs.data;
        cachedFlags.reviews = cRevs.data.length > 0;
      }
      if (cSgs && Array.isArray(cSgs.data) && get().sizeGuides.length === 0) {
        patch.sizeGuides = cSgs.data;
        cachedFlags.sizeGuides = cSgs.data.length > 0;
      }
      patch.hasCached = cachedFlags;
      set(patch as any);
    }

    // Fetch required storefront catalog resources first; optional secondary
    // resources run in parallel without blocking initial app readiness.
    const requiredTasks: Promise<unknown>[] = [
      get().fetchProducts({ admin: isAdmin }),
      get().fetchCategories(),
      get().fetchCollections(),
    ];
    const optionalTasks: Promise<unknown>[] = [
      get().fetchReviews({ admin: isAdmin }),
      get().fetchSizeGuides(),
    ];

    if (isAdmin) {
      optionalTasks.push(
        adminApi
          .listCoupons()
          .then((cpns) => {
            if (Array.isArray(cpns)) set({ coupons: cpns.map(mapCoupon) });
          })
          .catch(() => {})
      );
    }

    const optionalPromise = Promise.allSettled(optionalTasks);
    await Promise.allSettled(requiredTasks);
    set({ initialized: true });
    await optionalPromise;
    set({ loading: false });
    })();
    catalogBootstrapPromise = run.finally(() => {
      if (catalogBootstrapPromise === run) catalogBootstrapPromise = null;
    });
    return catalogBootstrapPromise;
  },

  addProduct: async (input) => {
    const item = await adminApi.createProduct(serializeProductPayload(input));
    const mapped = mapProduct(item);
    const next = [mapped, ...get().products];
    set({ products: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.products,
      next.filter((p) => p.status === 'active')
    );
    return mapped;
  },

  updateProduct: async (id, patch) => {
    const item = await adminApi.updateProduct(id, serializeProductPayload(patch));
    const mapped = mapProduct(item);
    const next = get().products.map((p) => (p.id === id ? mapped : p));
    set({ products: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.products,
      next.filter((p) => p.status === 'active')
    );
    return mapped;
  },

  deleteProduct: async (id) => {
    await adminApi.deleteProduct(id);
    const next = get().products.filter((p) => p.id !== id);
    set({ products: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.products,
      next.filter((p) => p.status === 'active')
    );
  },

  duplicateProduct: async (id) => {
    const source = get().products.find((p) => p.id === id);
    if (!source) return null;
    const suffix = Date.now().toString().slice(-4);
    const copy = {
      ...source,
      title: `${source.title} (Copy)`,
      slug: `${source.slug}-copy-${suffix}`,
      skuPrefix: `${source.skuPrefix}-${suffix}`,
      variants: source.variants.map((v) => ({ ...v, sku: `${v.sku}-${suffix}` })),
      status: 'draft' as const,
    };
    return get().addProduct(copy);
  },

  updateVariantStock: async (productId, variantId, stock) => {
    const cleanStock = Math.max(0, Math.floor(stock));
    const item = await adminApi.updateVariantStock(productId, variantId, cleanStock);
    const mapped = mapProduct(item);
    const next = get().products.map((p) => (p.id === productId ? mapped : p));
    set({ products: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.products,
      next.filter((p) => p.status === 'active')
    );
    return mapped;
  },

  addCategory: async (input) => {
    const payload = serializeCategoryPayload({
      ...input,
      enabled: input.enabled !== false,
      showInNav: input.showInNav !== false,
      parentId: input.parentId || null,
    });
    const item = await adminApi.createCategory(payload);
    const mapped = mapCategory(item);
    const next = [...get().categories, mapped];
    set({ categories: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.categories,
      next.filter((c) => c.enabled && !c.archived)
    );
    return mapped;
  },

  updateCategory: async (id, patch) => {
    const payload = serializeCategoryPayload(patch as Record<string, any>);
    const item = await adminApi.updateCategory(id, payload);
    const mapped = mapCategory(item);
    const next = get().categories.map((c) => (c.id === id ? mapped : c));
    set({ categories: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.categories,
      next.filter((c) => c.enabled && !c.archived)
    );
    return mapped;
  },

  deleteCategory: async (id) => {
    const result = await adminApi.deleteCategory(id);
    const next = result?.archived
      ? get().categories.map((c) => c.id === id ? { ...c, enabled: false, archived: true } : c)
      : get().categories.filter((c) => c.id !== id);
    set({ categories: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.categories,
      next.filter((c) => c.enabled && !c.archived)
    );
    return result;
  },

  addCollection: async (input) => {
    const payload = {
      ...input,
      visible: input.visible !== false,
      productIds: input.productIds || [],
    };
    const item = await adminApi.createCollection(payload);
    const mapped = mapCollection(item);
    const next = [...get().collections, mapped];
    set({ collections: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.collections,
      next.filter((c) => c.visible)
    );
    return mapped;
  },

  updateCollection: async (id, patch) => {
    const payload: any = { ...patch };
    if ((patch as any).productIds !== undefined) payload.productIds = (patch as any).productIds;
    if ((patch as any).visible !== undefined) payload.visible = (patch as any).visible;
    const item = await adminApi.updateCollection(id, payload);
    const mapped = mapCollection(item);
    const next = get().collections.map((c) => (c.id === id ? mapped : c));
    set({ collections: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.collections,
      next.filter((c) => c.visible)
    );
    return mapped;
  },

  deleteCollection: async (id) => {
    await adminApi.deleteCollection(id);
    const next = get().collections.filter((c) => c.id !== id);
    set({ collections: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.collections,
      next.filter((c) => c.visible)
    );
  },

  addCoupon: async (input) => {
    const payload = {
      code: String(input.code || '').trim().toUpperCase(),
      description: String(input.description || '').trim(),
      discountType: input.discountType,
      discountValue: Number(input.discountValue ?? input.value ?? 0),
      minimumOrder: Number(input.minimumOrder ?? input.minOrder ?? 0),
      maximumDiscount:
        input.maximumDiscount !== undefined
          ? input.maximumDiscount
          : input.maxDiscount != null && input.maxDiscount !== ''
            ? Number(input.maxDiscount)
            : null,
      usageLimit: Number(input.usageLimit ?? 0),
      perUserUsageLimit: Number(input.perUserUsageLimit ?? 0),
      startDate: input.startDate || null,
      expiryDate: input.expiryDate !== undefined ? input.expiryDate : (input.expiresAt || null),
      active: input.active !== false,
    };
    const item = await adminApi.createCoupon(payload);
    const mapped = mapCoupon(item);
    set((s) => ({ coupons: [mapped, ...s.coupons] }));
    return mapped;
  },

  updateCoupon: async (id, patch) => {
    const payload: Record<string, any> = {};
    if (patch.code !== undefined) payload.code = String(patch.code).trim().toUpperCase();
    if (patch.description !== undefined) payload.description = String(patch.description).trim();
    if (patch.discountType !== undefined) payload.discountType = patch.discountType;
    if ((patch as any).discountValue !== undefined || patch.value !== undefined) {
      payload.discountValue = Number((patch as any).discountValue ?? patch.value ?? 0);
    }
    if ((patch as any).minimumOrder !== undefined || patch.minOrder !== undefined) {
      payload.minimumOrder = Number((patch as any).minimumOrder ?? patch.minOrder ?? 0);
    }
    if ((patch as any).maximumDiscount !== undefined || patch.maxDiscount !== undefined) {
      const md = (patch as any).maximumDiscount !== undefined ? (patch as any).maximumDiscount : patch.maxDiscount;
      payload.maximumDiscount = md != null && md !== '' ? Number(md) : null;
    }
    if (patch.usageLimit !== undefined) payload.usageLimit = Number(patch.usageLimit ?? 0);
    if (patch.perUserUsageLimit !== undefined) payload.perUserUsageLimit = Number(patch.perUserUsageLimit ?? 0);
    if (patch.startDate !== undefined) payload.startDate = patch.startDate || null;
    if ((patch as any).expiryDate !== undefined || patch.expiresAt !== undefined) {
      const exp = (patch as any).expiryDate !== undefined ? (patch as any).expiryDate : patch.expiresAt;
      payload.expiryDate = exp || null;
    }
    if (patch.active !== undefined) payload.active = Boolean(patch.active);

    const item = await adminApi.updateCoupon(id, payload);
    const mapped = mapCoupon(item);
    set((s) => ({ coupons: s.coupons.map((c) => (c.id === id ? mapped : c)) }));
    return mapped;
  },

  deleteCoupon: async (id) => {
    await adminApi.deleteCoupon(id);
    set((s) => ({ coupons: s.coupons.filter((c) => c.id !== id) }));
  },

  addReview: async (input) => {
    const item = await submitReview(input);
    const mapped = mapReview(item);
    set((s) => ({ reviews: [mapped, ...s.reviews] }));
    return mapped;
  },

  updateReviewStatus: async (id, status) => {
    const statusMap: Record<Review['status'], string> = {
      approved: 'approved',
      hidden: 'rejected',
      pending: 'pending',
    };
    const item = await adminApi.updateReviewStatus(id, statusMap[status] || status);
    const mapped = mapReview(item);
    const next = get().reviews.map((r) => (r.id === id ? mapped : r));
    set({ reviews: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.reviews,
      next.filter((r) => r.status === 'approved')
    );
    return mapped;
  },

  deleteReview: async (id) => {
    await adminApi.deleteReview(id);
    const next = get().reviews.filter((r) => r.id !== id);
    set({ reviews: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.reviews,
      next.filter((r) => r.status === 'approved')
    );
  },

  addSizeGuide: async (input) => {
    const item = await adminApi.createSizeGuide(input);
    const mapped = mapSizeGuide(item);
    const next = [...get().sizeGuides, mapped];
    set({ sizeGuides: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.sizeGuides, next);
    return mapped;
  },

  updateSizeGuide: async (id, patch) => {
    const item = await adminApi.updateSizeGuide(id, patch);
    const mapped = mapSizeGuide(item);
    const next = get().sizeGuides.map((g) => (g.id === id ? mapped : g));
    set({ sizeGuides: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.sizeGuides, next);
    return mapped;
  },

  deleteSizeGuide: async (id) => {
    await adminApi.deleteSizeGuide(id);
    const next = get().sizeGuides.filter((g) => g.id !== id);
    set({ sizeGuides: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.sizeGuides, next);
  },

  resetCatalog: () => {
    invalidatePublicCache([
      PUBLIC_CACHE_KEYS.products,
      PUBLIC_CACHE_KEYS.categories,
      PUBLIC_CACHE_KEYS.collections,
      PUBLIC_CACHE_KEYS.reviews,
      PUBLIC_CACHE_KEYS.sizeGuides,
    ]).catch(() => {});
    set({
      products: [],
      categories: [],
      collections: [],
      coupons: [],
      reviews: [],
      sizeGuides: [],
      resourceStatus: { ...INITIAL_STATUS },
      hasCached: { ...INITIAL_CACHED },
    });
  },
}));
