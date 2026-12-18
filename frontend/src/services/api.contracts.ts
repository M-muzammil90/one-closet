/**
 * Future Backend Integration Contracts (Frontend-Only Prototype)
 *
 * No backend, database, authentication server, Cloudinary upload, payment gateway,
 * or courier API is implemented in this build. All application state is persisted
 * strictly in the browser via Zustand + localStorage for local demonstration.
 *
 * Replace the local store calls with implementations of these interfaces when
 * connecting your ZEVRANO Express / MongoDB / Cloudinary backend.
 */

import type {
  AdminProfile,
  Banner,
  Category,
  Collection,
  Coupon,
  Customer,
  DemoUser,
  Fabric,
  FabricsBranding,
  FooterColumn,
  HomepageSection,
  MediaItem,
  NavItem,
  Order,
  OrderStatus,
  Product,
  Review,
  ReviewStatus,
  SiteSettings,
  SizeGuide,
} from '../types';

export const API_ENDPOINTS = {
  products: '/api/products',
  productVariantStock: (productId: string, variantId: string) =>
    `/api/products/${productId}/variants/${variantId}/stock`,
  categories: '/api/categories',
  collections: '/api/collections',
  fabrics: '/api/fabrics',
  fabricsBranding: '/api/cms/fabrics-branding',
  orders: '/api/orders',
  orderTrack: '/api/orders/track',
  customers: '/api/customers',
  auth: {
    login: '/api/auth/login',
    register: '/api/auth/register',
    forgotPassword: '/api/auth/forgot-password',
    me: '/api/auth/me',
    wishlist: '/api/auth/wishlist',
  },
  banners: '/api/cms/banners',
  homepage: '/api/cms/homepage',
  navigation: '/api/cms/navigation',
  footer: '/api/cms/footer',
  settings: '/api/cms/settings',
  adminProfile: '/api/cms/admin-profile',
  mediaUpload: '/api/media/upload',
  media: '/api/media',
  coupons: '/api/coupons',
  couponsValidate: '/api/coupons/validate',
  reviews: '/api/reviews',
  sizeGuides: '/api/size-guides',
  contact: '/api/contact',
} as const;

export interface ProductServiceContract {
  list(params?: Record<string, string>): Promise<Product[]>;
  getBySlug(slug: string): Promise<Product | null>;
  create(payload: Omit<Product, 'id' | 'createdAt'>): Promise<Product>;
  update(id: string, payload: Partial<Product>): Promise<Product>;
  updateVariantStock(productId: string, variantId: string, stock: number): Promise<Product>;
  remove(id: string): Promise<void>;
}

export interface CategoryServiceContract {
  list(): Promise<Category[]>;
  create(payload: Omit<Category, 'id'>): Promise<Category>;
  update(id: string, payload: Partial<Category>): Promise<Category>;
  remove(id: string): Promise<void>;
}

export interface CollectionServiceContract {
  list(): Promise<Collection[]>;
  getBySlug(slug: string): Promise<Collection | null>;
  create(payload: Omit<Collection, 'id'>): Promise<Collection>;
  update(id: string, payload: Partial<Collection>): Promise<Collection>;
  remove(id: string): Promise<void>;
}

export interface FabricServiceContract {
  list(): Promise<Fabric[]>;
  create(payload: Omit<Fabric, 'id'>): Promise<Fabric>;
  update(id: string, payload: Partial<Fabric>): Promise<Fabric>;
  remove(id: string): Promise<void>;
  getBranding(): Promise<FabricsBranding>;
  updateBranding(patch: Partial<FabricsBranding>): Promise<FabricsBranding>;
}

export interface OrderServiceContract {
  create(
    payload: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status' | 'statusUpdatedAt'>
  ): Promise<Order>;
  list(): Promise<Order[]>;
  getById(id: string): Promise<Order | null>;
  updateStatus(id: string, status: OrderStatus): Promise<Order>;
  track(orderNumber: string, phone: string): Promise<Order | null>;
}

export interface CustomerServiceContract {
  list(): Promise<Customer[]>;
  updateNotes(id: string, notes: string): Promise<Customer>;
}

export interface AuthServiceContract {
  login(
    email: string,
    password: string
  ): Promise<{ user: Omit<DemoUser, 'passwordDemo'>; token: string }>;
  register(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ user: Omit<DemoUser, 'passwordDemo'>; token: string }>;
  getProfile(): Promise<Omit<DemoUser, 'passwordDemo'>>;
  updateProfile(
    patch: Partial<Pick<DemoUser, 'name' | 'phone' | 'city' | 'address'>>
  ): Promise<Omit<DemoUser, 'passwordDemo'>>;
  syncWishlist(productIds: string[]): Promise<string[]>;
  requestPasswordReset(email: string): Promise<{ accepted: boolean }>;
}

export interface MediaServiceContract {
  list(): Promise<MediaItem[]>;
  upload(file: File): Promise<MediaItem>;
  remove(id: string): Promise<void>;
}

export interface CouponServiceContract {
  list(): Promise<Coupon[]>;
  create(payload: Omit<Coupon, 'id' | 'usageCount'>): Promise<Coupon>;
  update(id: string, patch: Partial<Coupon>): Promise<Coupon>;
  remove(id: string): Promise<void>;
  validate(code: string, subtotal: number): Promise<{
    valid: boolean;
    coupon?: Coupon;
    discountAmount?: number;
    reason?: string;
  }>;
}

export interface ReviewServiceContract {
  list(productId?: string): Promise<Review[]>;
  submit(payload: Omit<Review, 'id' | 'createdAt' | 'status' | 'isDemo'>): Promise<Review>;
  updateStatus(id: string, status: ReviewStatus): Promise<Review>;
  remove(id: string): Promise<void>;
}

export interface SizeGuideServiceContract {
  list(): Promise<SizeGuide[]>;
  create(payload: Omit<SizeGuide, 'id'>): Promise<SizeGuide>;
  update(id: string, patch: Partial<SizeGuide>): Promise<SizeGuide>;
  remove(id: string): Promise<void>;
}

export interface CmsServiceContract {
  getHomepage(): Promise<HomepageSection[]>;
  saveHomepage(sections: HomepageSection[]): Promise<HomepageSection[]>;
  getBanners(): Promise<Banner[]>;
  createBanner(payload: Omit<Banner, 'id'>): Promise<Banner>;
  updateBanner(id: string, patch: Partial<Banner>): Promise<Banner>;
  removeBanner(id: string): Promise<void>;
  getNavigation(): Promise<NavItem[]>;
  saveNavigation(items: NavItem[]): Promise<NavItem[]>;
  getFooter(): Promise<FooterColumn[]>;
  saveFooter(columns: FooterColumn[]): Promise<FooterColumn[]>;
  getSettings(): Promise<SiteSettings>;
  updateSettings(patch: Partial<SiteSettings>): Promise<SiteSettings>;
  getAdminProfile(): Promise<AdminProfile>;
  updateAdminProfile(patch: Partial<AdminProfile>): Promise<AdminProfile>;
}
