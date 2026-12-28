export type Department = 'men' | 'women' | 'unisex';

export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export type ImageFocalPreset =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'upper-body'
  | 'lower-body'
  | 'hero-left-space'
  | 'hero-woman'
  | 'hero-man'
  | 'brand-left'
  | 'brand-center'
  | 'brand-right'
  | 'detail-chest'
  | 'detail-waist';

export type ImageTonePreset =
  | 'natural'
  | 'mono'
  | 'crisp-light'
  | 'warm-stone'
  | 'deep-olive'
  | 'charcoal';

export interface ProductMedia {
  url: string;
  alt: string;
  preset?: ImageFocalPreset;
  tone?: ImageTonePreset;
}

export interface ProductColor {
  name: string;
  hex: string;
  imageIndex?: number;
  tone?: ImageTonePreset;
}

export interface ProductVariant {
  id: string;
  color: string;
  size: SizeCode;
  sku: string;
  stock: number;
  price?: number | null;
  salePrice?: number | null;
}

export type ProductStatus = 'active' | 'draft' | 'archived';

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  details: string[];
  care: string[];
  fabric: string;
  fit: string;
  garmentType: 'tshirt' | 'shirt' | 'trouser' | 'hoodie' | 'outerwear';
  categoryId: string;
  department: Department;
  price: number;
  salePrice?: number | null;
  discountType?: 'percentage' | 'fixed' | null;
  discountValue?: number | null;
  discountActive?: boolean;
  effectivePrice?: number;
  discountPercent?: number;
  isOnSale?: boolean;
  images: ProductMedia[];
  colors: ProductColor[];
  sizes: SizeCode[];
  variants: ProductVariant[];
  skuPrefix: string;
  status: ProductStatus;
  featured: boolean;
  newArrival: boolean;
  displayOrder: number;
  sizeGuideId?: string;
  seo?: {
    title?: string;
    description?: string;
  };
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  imagePreset?: ImageFocalPreset;
  parentId: string | null;
  department: Department;
  enabled: boolean;
  archived: boolean;
  showInNav: boolean;
  showOnHomepage: boolean;
  displayOrder: number;
}

export interface Collection {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  image: string;
  imagePreset?: ImageFocalPreset;
  productIds: string[];
  featured: boolean;
  visible: boolean;
  displayOrder: number;
}

export type BannerLocation =
  | 'homepage_hero'
  | 'fabrics_page'
  | 'men_page'
  | 'women_page'
  | 'shop_page'
  | 'category_page'
  | 'editorial_section'
  | 'product_campaign'
  | 'above_footer';

export type TextAlignment = 'left' | 'center' | 'right';

export type ImagePosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-right'
  | 'center-right';

export interface Banner {
  id: string;
  name: string;
  desktopImage: string;
  mobileImage: string;
  heading: string;
  subtitle: string;
  description: string;
  buttonText: string;
  buttonLink: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  textAlignment: TextAlignment;
  imagePosition: ImagePosition;
  overlayStrength: number; // 0 to 80
  textTheme?: 'light' | 'dark';
  location: BannerLocation;
  categorySlug?: string;
  displayOrder: number;
  visible: boolean;
}

export type HomepageSectionType =
  | 'hero_banner'
  | 'brand_marquee'
  | 'trust_benefits'
  | 'men_women_split'
  | 'new_arrivals'
  | 'featured_products'
  | 'shop_by_category'
  | 'editorial_banner'
  | 'brand_story'
  | 'promotional_campaign'
  | 'customer_reviews'
  | 'full_width_brand_banner';

export interface HomepageSection {
  id: string;
  type: HomepageSectionType;
  label: string;
  visible: boolean;
  order: number;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  body?: string;
  buttonText?: string;
  buttonLink?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  bannerId?: string;
  image?: string;
  mobileImage?: string;
  secondaryImage?: string;
  leftTitle?: string;
  leftSubtitle?: string;
  leftLink?: string;
  leftImage?: string;
  rightTitle?: string;
  rightSubtitle?: string;
  rightLink?: string;
  rightImage?: string;
  productIds?: string[];
  categoryIds?: string[];
  maxItems?: number;
  textAlignment?: TextAlignment;
  overlayStrength?: number;
  textTheme?: 'light' | 'dark';
}

export type NavLinkType = 'custom' | 'category' | 'collection' | 'department';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  type: NavLinkType;
  visible: boolean;
  order: number;
  hasMegaMenu?: boolean;
  department?: Department;
}

export interface FooterLink {
  id: string;
  label: string;
  path: string;
}

export interface FooterColumn {
  id: string;
  title: string;
  links: FooterLink[];
}

export interface SizeGuideRow {
  size: SizeCode;
  measurements: Record<string, number>; // stored in cm
}

export interface SizeGuide {
  id: string;
  title: string;
  categorySlug: string;
  fitNote: string;
  columns: { key: string; label: string }[];
  rows: SizeGuideRow[];
}

export type DiscountType = 'percentage' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: DiscountType;
  value: number;
  minOrder: number;
  maxDiscount?: number | null;
  startDate?: string;
  expiresAt: string;
  usageCount: number;
  usageLimit: number;
  perUserUsageLimit?: number;
  active: boolean;
}

export type ReviewStatus = 'pending' | 'approved' | 'hidden';

export interface Review {
  id: string;
  productId: string;
  productTitle?: string;
  productSlug?: string;
  productImage?: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase?: boolean;
  status: ReviewStatus;
  createdAt: string;
  isDemo: boolean;
}

export type MediaSource = 'builtin' | 'local_preview';

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  category: 'campaign' | 'product' | 'editorial' | 'category' | 'upload';
  aspect: string;
  source: MediaSource;
  alt: string;
  createdAt: string;
  sizeLabel?: string;
}

export type OrderStatus =
  | 'order_placed'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered';

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'order_placed',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export interface OrderItem {
  productId: string;
  title: string;
  slug: string;
  image: string;
  imagePreset?: ImageFocalPreset;
  color: string;
  colorHex: string;
  size: SizeCode;
  sku: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  shippingFee: number;
  total: number;
  paymentMethod: 'cod';
  status: OrderStatus;
  statusUpdatedAt: string;
  createdAt: string;
  isDemo: true;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  joinedAt: string;
  isDemo: true;
}

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  passwordDemo: string; // Stored strictly in local browser prototype state
  createdAt: string;
}

export interface CartItem {
  key: string; // server cart item id (legacy carts may use productId::color::size)
  variantId?: string;
  productId: string;
  title: string;
  slug: string;
  image: string;
  imagePreset?: ImageFocalPreset;
  color: string;
  colorHex: string;
  size: SizeCode;
  sku: string;
  price: number;
  quantity: number;
  maxStock: number;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  logo?: string;
  logoText?: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
  currencyCode: string;
  currencySymbol: string;
  freeShippingThreshold: number;
  flatShippingFee: number;
  codEnabled: boolean;
  contactEmail: string;
  contactPhone: string;
  studioCity: string;
  instagramHandle: string;
  tiktokHandle: string;
  supportHours: string;
}

export interface AdminProfile {
  name: string;
  role: string;
  email: string;
  location: string;
  notifyNewOrders: boolean;
  notifyLowStock: boolean;
  lowStockThreshold: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'default' | 'olive' | 'error';
}

export type FabricCategory = 'Jersey' | 'Poplin' | 'Fleece' | 'Twill' | 'Gabardine' | 'Blends';

export interface Fabric {
  id: string;
  name: string;
  slug: string;
  category: FabricCategory;
  weightGsm: string;
  composition: string;
  feel: string;
  season: string;
  careSummary: string;
  description: string;
  price: number;
  salePrice?: number | null;
  image: string;
  imagePreset?: ImageFocalPreset;
  swatchHex: string;
  featured: boolean;
  approvedForHome: boolean;
  visible: boolean;
  displayOrder: number;
}

export interface FabricsBranding {
  eyebrow: string;
  heading: string;
  body: string;
  image: string;
  ctaText: string;
  ctaLink: string;
  visible: boolean;
}
