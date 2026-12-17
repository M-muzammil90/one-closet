import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  INITIAL_CATEGORIES,
  INITIAL_COLLECTIONS,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SIZE_GUIDES,
} from '../data/seed';
import type {
  Category,
  Collection,
  Coupon,
  Product,
  Review,
  SizeGuide,
} from '../types';
import { slugify, uid } from '../utils/format';

interface CatalogState {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  coupons: Coupon[];
  reviews: Review[];
  sizeGuides: SizeGuide[];

  // Products
  addProduct: (input: Omit<Product, 'id' | 'createdAt'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  duplicateProduct: (id: string) => Product | null;
  updateVariantStock: (productId: string, variantId: string, stock: number) => void;
  decrementVariantStock: (productId: string, color: string, size: string, qty: number) => void;

  // Categories
  addCategory: (input: Omit<Category, 'id'>) => Category;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  // Collections
  addCollection: (input: Omit<Collection, 'id'>) => Collection;
  updateCollection: (id: string, patch: Partial<Collection>) => void;
  deleteCollection: (id: string) => void;

  // Coupons
  addCoupon: (input: Omit<Coupon, 'id' | 'usageCount'>) => Coupon;
  updateCoupon: (id: string, patch: Partial<Coupon>) => void;
  deleteCoupon: (id: string) => void;
  incrementCouponUsage: (code: string) => void;

  // Reviews
  addReview: (input: Omit<Review, 'id' | 'createdAt' | 'isDemo'>) => Review;
  updateReviewStatus: (id: string, status: Review['status']) => void;
  deleteReview: (id: string) => void;

  // Size guides
  addSizeGuide: (input: Omit<SizeGuide, 'id'>) => SizeGuide;
  updateSizeGuide: (id: string, patch: Partial<SizeGuide>) => void;
  deleteSizeGuide: (id: string) => void;

  resetCatalog: () => void;
}

export const useCatalogStore = create<CatalogState>()(
  persist(
    (set, get) => ({
      products: INITIAL_PRODUCTS,
      categories: INITIAL_CATEGORIES,
      collections: INITIAL_COLLECTIONS,
      coupons: INITIAL_COUPONS,
      reviews: INITIAL_REVIEWS,
      sizeGuides: INITIAL_SIZE_GUIDES,

      addProduct: (input) => {
        const baseSlug = input.slug ? slugify(input.slug) : slugify(input.title);
        const existingSlugs = new Set(get().products.map((p) => p.slug));
        let uniqueSlug = baseSlug || uid('product');
        let counter = 2;
        while (existingSlugs.has(uniqueSlug)) {
          uniqueSlug = `${baseSlug}-${counter}`;
          counter += 1;
        }
        const created: Product = {
          ...input,
          id: uid('prod'),
          slug: uniqueSlug,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((state) => ({ products: [created, ...state.products] }));
        return created;
      },

      updateProduct: (id, patch) => {
        set((state) => ({
          products: state.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
      },

      deleteProduct: (id) => {
        set((state) => ({
          products: state.products.filter((p) => p.id !== id),
          collections: state.collections.map((c) => ({
            ...c,
            productIds: c.productIds.filter((pid) => pid !== id),
          })),
        }));
      },

      duplicateProduct: (id) => {
        const source = get().products.find((p) => p.id === id);
        if (!source) return null;
        const copyPrefix = `${source.skuPrefix}C`;
        return get().addProduct({
          ...source,
          title: `${source.title} (Copy)`,
          slug: `${source.slug}-copy`,
          status: 'draft',
          skuPrefix: copyPrefix,
          variants: source.variants.map((v) => ({
            ...v,
            id: uid('var'),
            sku: `${v.sku}-C`,
          })),
        });
      },

      updateVariantStock: (productId, variantId, stock) => {
        const safeStock = Math.max(0, Math.floor(stock));
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  variants: p.variants.map((v) =>
                    v.id === variantId ? { ...v, stock: safeStock } : v
                  ),
                }
              : p
          ),
        }));
      },

      decrementVariantStock: (productId, color, size, qty) => {
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  variants: p.variants.map((v) =>
                    v.color === color && v.size === size
                      ? { ...v, stock: Math.max(0, v.stock - qty) }
                      : v
                  ),
                }
              : p
          ),
        }));
      },

      addCategory: (input) => {
        const baseSlug = input.slug ? slugify(input.slug) : slugify(input.name);
        const existing = new Set(get().categories.map((c) => c.slug));
        let uniqueSlug = baseSlug || uid('category');
        let counter = 2;
        while (existing.has(uniqueSlug)) {
          uniqueSlug = `${baseSlug}-${counter}`;
          counter += 1;
        }
        const created: Category = {
          ...input,
          id: uid('cat'),
          slug: uniqueSlug,
        };
        set((state) => ({ categories: [...state.categories, created] }));
        return created;
      },

      updateCategory: (id, patch) => {
        set((state) => ({
          categories: state.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
      },

      deleteCategory: (id) => {
        set((state) => ({
          categories: state.categories
            .filter((c) => c.id !== id)
            .map((c) => (c.parentId === id ? { ...c, parentId: null } : c)),
        }));
      },

      addCollection: (input) => {
        const baseSlug = input.slug ? slugify(input.slug) : slugify(input.title);
        const existing = new Set(get().collections.map((c) => c.slug));
        let uniqueSlug = baseSlug || uid('collection');
        let counter = 2;
        while (existing.has(uniqueSlug)) {
          uniqueSlug = `${baseSlug}-${counter}`;
          counter += 1;
        }
        const created: Collection = {
          ...input,
          id: uid('col'),
          slug: uniqueSlug,
        };
        set((state) => ({ collections: [...state.collections, created] }));
        return created;
      },

      updateCollection: (id, patch) => {
        set((state) => ({
          collections: state.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
      },

      deleteCollection: (id) => {
        set((state) => ({
          collections: state.collections.filter((c) => c.id !== id),
        }));
      },

      addCoupon: (input) => {
        const created: Coupon = {
          ...input,
          id: uid('cpn'),
          code: input.code.trim().toUpperCase(),
          usageCount: 0,
        };
        set((state) => ({ coupons: [created, ...state.coupons] }));
        return created;
      },

      updateCoupon: (id, patch) => {
        set((state) => ({
          coupons: state.coupons.map((c) =>
            c.id === id
              ? { ...c, ...patch, code: patch.code ? patch.code.trim().toUpperCase() : c.code }
              : c
          ),
        }));
      },

      deleteCoupon: (id) => {
        set((state) => ({ coupons: state.coupons.filter((c) => c.id !== id) }));
      },

      incrementCouponUsage: (code) => {
        const upper = code.trim().toUpperCase();
        set((state) => ({
          coupons: state.coupons.map((c) =>
            c.code === upper ? { ...c, usageCount: c.usageCount + 1 } : c
          ),
        }));
      },

      addReview: (input) => {
        const created: Review = {
          ...input,
          id: uid('rev'),
          createdAt: new Date().toISOString().slice(0, 10),
          isDemo: true,
        };
        set((state) => ({ reviews: [created, ...state.reviews] }));
        return created;
      },

      updateReviewStatus: (id, status) => {
        set((state) => ({
          reviews: state.reviews.map((r) => (r.id === id ? { ...r, status } : r)),
        }));
      },

      deleteReview: (id) => {
        set((state) => ({ reviews: state.reviews.filter((r) => r.id !== id) }));
      },

      addSizeGuide: (input) => {
        const created: SizeGuide = {
          ...input,
          id: uid('sg'),
        };
        set((state) => ({ sizeGuides: [...state.sizeGuides, created] }));
        return created;
      },

      updateSizeGuide: (id, patch) => {
        set((state) => ({
          sizeGuides: state.sizeGuides.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        }));
      },

      deleteSizeGuide: (id) => {
        set((state) => ({ sizeGuides: state.sizeGuides.filter((g) => g.id !== id) }));
      },

      resetCatalog: () =>
        set({
          products: INITIAL_PRODUCTS,
          categories: INITIAL_CATEGORIES,
          collections: INITIAL_COLLECTIONS,
          coupons: INITIAL_COUPONS,
          reviews: INITIAL_REVIEWS,
          sizeGuides: INITIAL_SIZE_GUIDES,
        }),
    }),
    {
      name: 'muzave-catalog-v1',
    }
  )
);
