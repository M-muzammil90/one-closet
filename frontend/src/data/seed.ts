import type { Category, Collection, Coupon, Product, Review, SizeGuide, Banner, HomepageSection, NavItem, FooterColumn, SiteSettings, AdminProfile, Fabric, FabricsBranding } from '../types';

export const INITIAL_PRODUCTS: Product[] = [];
export const INITIAL_CATEGORIES: Category[] = [];
export const INITIAL_COLLECTIONS: Collection[] = [];
export const INITIAL_COUPONS: Coupon[] = [];
export const INITIAL_REVIEWS: Review[] = [];
export const INITIAL_SIZE_GUIDES: SizeGuide[] = [];
export const INITIAL_BANNERS: Banner[] = [];
export const INITIAL_HOMEPAGE_SECTIONS: HomepageSection[] = [];
export const INITIAL_NAV_ITEMS: NavItem[] = [
  { id: 'nav-home', label: 'Home', path: '/', type: 'custom', visible: true, order: 1 },
  { id: 'nav-shop', label: 'Shop', path: '/shop', type: 'custom', visible: true, order: 2 },
  { id: 'nav-men', label: 'Men', path: '/men', type: 'department', department: 'men', hasMegaMenu: true, visible: true, order: 3 },
  { id: 'nav-women', label: 'Women', path: '/women', type: 'department', department: 'women', hasMegaMenu: true, visible: true, order: 4 },
  { id: 'nav-collections', label: 'Collections', path: '/collections', type: 'collection', hasMegaMenu: true, visible: true, order: 5 },
  { id: 'nav-fabrics', label: 'Fabrics', path: '/fabrics', type: 'custom', visible: true, order: 6 },
  { id: 'nav-track', label: 'Track Order', path: '/track-order', type: 'custom', visible: true, order: 7 },
];
export const INITIAL_FOOTER_COLUMNS: FooterColumn[] = [
  { id: 'ft-shop', title: 'Shop', links: [{ id: 'f1', label: 'All Products', path: '/shop' }, { id: 'f2', label: 'Men', path: '/men' }, { id: 'f3', label: 'Women', path: '/women' }, { id: 'f4', label: 'Collections', path: '/collections' }] },
  { id: 'ft-help', title: 'Help', links: [{ id: 'f5', label: 'Track Order', path: '/track-order' }, { id: 'f6', label: 'Shipping Policy', path: '/shipping-policy' }, { id: 'f6b', label: 'Returns & Exchanges', path: '/returns' }, { id: 'f7', label: 'Size Guide', path: '/size-guide' }, { id: 'f8', label: 'Contact', path: '/contact' }] },
  { id: 'ft-brand', title: 'ZAVRENO', links: [{ id: 'f9', label: 'About', path: '/about' }, { id: 'f10', label: 'Fabrics', path: '/fabrics' }, { id: 'f11', label: 'Privacy Policy', path: '/privacy-policy' }] },
];
export const INITIAL_SETTINGS: SiteSettings = {
  brandName: 'ZAVRENO',
  tagline: 'Contemporary Menswear & Womenswear',
  logo: '/assets/brand/zavreno-logo-black.png',
  logoText: 'ZAVRENO',
  currencyCode: 'PKR',
  currencySymbol: 'Rs.',
  announcementEnabled: false,
  announcementText: '',
  announcementLink: '/shop',
  supportEmail: '',
  supportPhone: '',
  contactEmail: '',
  contactPhone: '',
  whatsapp: '',
  address: '',
  city: '',
  studioCity: '',
  deliveryNote: 'Cash on Delivery available across Pakistan.',
  shippingFee: 250,
  flatShippingFee: 250,
  freeShippingThreshold: 5000,
  codEnabled: true,
  instagramUrl: '',
  facebookUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  instagramHandle: '',
  tiktokHandle: '',
  supportHours: '',
  storeEnabled: true,
} as unknown as SiteSettings;
export const INITIAL_ADMIN_PROFILE: AdminProfile = { name: 'Admin', email: '', role: 'Administrator', location: '', notifyNewOrders: true, notifyLowStock: true, lowStockThreshold: 5 } as AdminProfile;
export const INITIAL_FABRICS: Fabric[] = [];
export const INITIAL_FABRICS_BRANDING: FabricsBranding = { eyebrow: 'Materials', heading: 'Fabrics', body: 'Fabric details will appear here once added from admin.', image: '', ctaText: 'Shop Now', ctaLink: '/shop', visible: true, heroTitle: 'Fabrics', heroSubtitle: 'Fabric details will appear here once added from admin.', intro: '' } as unknown as FabricsBranding;
