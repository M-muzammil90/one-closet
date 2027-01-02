import { create } from 'zustand';
import { INITIAL_ADMIN_PROFILE, INITIAL_FABRICS_BRANDING, INITIAL_FOOTER_COLUMNS, INITIAL_NAV_ITEMS, INITIAL_SETTINGS } from '../data/seed';
import type { AdminProfile, Banner, Fabric, FabricsBranding, FooterColumn, HomepageSection, MediaItem, NavItem, SiteSettings } from '../types';
import { api, withRetry } from '../services/api';
import { adminApi } from '../services/admin.service';
import { deleteMedia } from '../services/media.service';
import { uid } from '../utils/format';
import { PUBLIC_BRAND_NAME, publicBrandName } from '../utils/brand';
import { getBanners, getFabrics, getFooter, getHomepage, getNavigation, getSettings } from '../services/catalog.service';
import { resolveCollectionStatus, type ResourceLoadStatus } from './useCatalogStore';
import { useConnectivityStore } from './useConnectivityStore';
import {
  PUBLIC_CACHE_KEYS,
  invalidatePublicCache,
  readPublicCache,
  writePublicCache,
} from '../utils/publicCache';

export type CmsResourceKey =
  | 'homepageSections'
  | 'banners'
  | 'fabrics'
  | 'fabricsBranding'
  | 'navItems'
  | 'footerColumns'
  | 'settings';

export function mapBanner(b: any): Banner {
  return {
    id: String(b._id || b.id),
    name: b.name || b.heading || 'Banner',
    desktopImage: b.desktopImage || b.image || '',
    mobileImage: b.mobileImage || b.desktopImage || b.image || '',
    heading: b.heading || '',
    subtitle: b.subtitle || '',
    description: b.description || '',
    buttonText: b.buttonText || b.ctaText || '',
    buttonLink: b.buttonLink || b.ctaLink || '',
    secondaryButtonText: b.secondaryButtonText || '',
    secondaryButtonLink: b.secondaryButtonLink || '',
    textAlignment: b.textAlignment || 'left',
    imagePosition: b.imagePosition || 'center',
    overlayStrength: Number(b.overlayStrength ?? 35),
    textTheme: b.textTheme || 'light',
    location: b.location || 'homepage_hero',
    categorySlug: b.categorySlug || '',
    displayOrder: Number(b.displayOrder || b.order || 0),
    visible: b.visible !== false && b.active !== false,
  } as Banner;
}

export function mapSection(s: any): HomepageSection {
  const c = s.content || s;
  const resolvedType = s.type || c?.type || '';
  return {
    ...c,
    // The homepage PUT replaces Mongo documents on each save. Keep the client key
    // stable so the Builder selection does not jump back to the first section.
    id: String(s.key || c?.id || s.id || s._id || uid('sec')),
    type: resolvedType,
    label: s.label || c?.label || s.title || resolvedType || 'Section',
    visible: s.visible !== false && s.enabled !== false,
    order: Number(s.order || 0),
  } as HomepageSection;
}

export function mapSettings(x: any): SiteSettings {
  return {
    ...INITIAL_SETTINGS,
    brandName: publicBrandName(x.brandName || x.storeName || INITIAL_SETTINGS.brandName),
    tagline: x.tagline ?? INITIAL_SETTINGS.tagline,
    logo: x.logo || INITIAL_SETTINGS.logo || '/assets/brand/zavreno-logo-black.png',
    logoText: publicBrandName(x.logoText || x.brandName || x.storeName || PUBLIC_BRAND_NAME),
    currencyCode: x.currencyCode || x.currency || 'PKR',
    currencySymbol: x.currencySymbol || 'Rs.',
    announcementEnabled: Boolean(x.announcementEnabled),
    announcementText: x.announcementText || '',
    announcementLink: x.announcementLink || '/shop',
    supportEmail: x.supportEmail || '',
    supportPhone: x.supportPhone || x.whatsappNumber || '',
    contactEmail: x.supportEmail || '',
    contactPhone: x.supportPhone || x.whatsappNumber || '',
    whatsapp: x.whatsappNumber || '',
    address: x.address || '',
    city: x.city || '',
    studioCity: x.city || '',
    deliveryNote: x.deliveryNote || 'Cash on Delivery available across Pakistan.',
    shippingFee: Number(x.shippingFee ?? 250),
    flatShippingFee: Number(x.shippingFee ?? 250),
    freeShippingThreshold: Number(x.freeShippingThreshold ?? 5000),
    codEnabled: x.codEnabled !== false,
    instagramUrl: x.socialLinks?.instagram || '',
    facebookUrl: x.socialLinks?.facebook || '',
    tiktokUrl: x.socialLinks?.tiktok || '',
    youtubeUrl: x.socialLinks?.youtube || '',
    instagramHandle: x.socialLinks?.instagram || '',
    tiktokHandle: x.socialLinks?.tiktok || '',
    supportHours: x.supportHours || '',
    storeEnabled: x.storeEnabled !== false,
  } as SiteSettings;
}

export function mapMedia(m: any): MediaItem {
  return {
    id: String(m._id || m.id),
    name: m.name || 'Upload',
    url: m.url,
    category: (m.category || 'upload') as MediaItem['category'],
    aspect: m.width && m.height ? `${m.width}:${m.height}` : '4:5',
    source: 'builtin',
    alt: m.alt || m.name || '',
    createdAt: String(m.createdAt || '').slice(0, 10),
    sizeLabel: m.sizeLabel,
  };
}

interface CmsState {
  homepageSections: HomepageSection[];
  banners: Banner[];
  fabrics: Fabric[];
  fabricsBranding: FabricsBranding;
  navItems: NavItem[];
  footerColumns: FooterColumn[];
  media: MediaItem[];
  settings: SiteSettings;
  adminProfile: AdminProfile;
  loading: boolean;
  initialized: boolean;
  cacheHydrated: boolean;
  resourceStatus: Record<CmsResourceKey, ResourceLoadStatus>;
  hasCached: Record<CmsResourceKey, boolean>;
  bootstrap: (opts?: { admin?: boolean }) => Promise<void>;
  fetchHomepageSections: (opts?: { admin?: boolean }) => Promise<void>;
  fetchBanners: (opts?: { admin?: boolean }) => Promise<void>;
  fetchFabrics: () => Promise<void>;
  fetchFabricsBranding: () => Promise<void>;
  fetchNavigation: () => Promise<void>;
  fetchFooter: () => Promise<void>;
  fetchSettings: () => Promise<void>;
  saveHomepage: (sectionsOverride?: HomepageSection[]) => Promise<void>;
  addSection: (section: any) => Promise<HomepageSection>;
  updateSection: (id: string, patch: Partial<HomepageSection>) => Promise<void>;
  deleteSection: (id: string) => Promise<void>;
  moveSection: (id: string, direction: 'up' | 'down') => Promise<void>;
  toggleSectionVisibility: (id: string) => Promise<void>;
  addBanner: (banner: any) => Promise<Banner>;
  updateBanner: (id: string, patch: Partial<Banner>) => Promise<Banner>;
  deleteBanner: (id: string) => Promise<void>;
  addFabric: (fabric: any) => Promise<Fabric>;
  updateFabric: (id: string, patch: Partial<Fabric>) => Promise<Fabric>;
  deleteFabric: (id: string) => Promise<void>;
  updateFabricsBranding: (patch: Partial<FabricsBranding>) => Promise<FabricsBranding>;
  addNavItem: (item: any) => Promise<NavItem>;
  updateNavItem: (id: string, patch: Partial<NavItem>) => Promise<void>;
  deleteNavItem: (id: string) => Promise<void>;
  moveNavItem: (id: string, direction: 'up' | 'down') => Promise<void>;
  updateFooterColumns: (columns: FooterColumn[]) => Promise<void>;
  addMediaItem: (item: any) => MediaItem;
  loadMedia: () => Promise<void>;
  deleteMediaItem: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<SiteSettings>) => Promise<SiteSettings>;
  updateAdminProfile: (patch: Partial<AdminProfile>) => void;
  resetCms: () => void;
}

const cmsControllers: Partial<Record<CmsResourceKey, AbortController>> = {};
let cmsBootstrapPromise: Promise<void> | null = null;
let cmsBootstrapAdmin = false;

function nextCmsSignal(key: CmsResourceKey): AbortSignal {
  cmsControllers[key]?.abort();
  const controller = new AbortController();
  cmsControllers[key] = controller;
  return controller.signal;
}

const INITIAL_CMS_STATUS: Record<CmsResourceKey, ResourceLoadStatus> = {
  homepageSections: 'idle',
  banners: 'idle',
  fabrics: 'idle',
  fabricsBranding: 'idle',
  navItems: 'idle',
  footerColumns: 'idle',
  settings: 'idle',
};

const INITIAL_CMS_CACHED: Record<CmsResourceKey, boolean> = {
  homepageSections: false,
  banners: false,
  fabrics: false,
  fabricsBranding: false,
  navItems: false,
  footerColumns: false,
  settings: false,
};

export const useCmsStore = create<CmsState>((set, get) => ({
  homepageSections: [],
  banners: [],
  fabrics: [],
  fabricsBranding: INITIAL_FABRICS_BRANDING,
  navItems: INITIAL_NAV_ITEMS,
  footerColumns: INITIAL_FOOTER_COLUMNS,
  media: [],
  settings: INITIAL_SETTINGS,
  adminProfile: INITIAL_ADMIN_PROFILE,
  loading: false,
  initialized: false,
  cacheHydrated: false,
  resourceStatus: { ...INITIAL_CMS_STATUS },
  hasCached: { ...INITIAL_CMS_CACHED },

  fetchSettings: async () => {
    const signal = nextCmsSignal('settings');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, settings: 'loading' } }));
    try {
      const settings = await withRetry(() => getSettings({ signal }), { retries: 2, signal });
      if (signal.aborted || !settings) return;
      const mapped = mapSettings(settings);
      set((s) => ({
        settings: mapped,
        resourceStatus: { ...s.resourceStatus, settings: 'success' },
        hasCached: { ...s.hasCached, settings: true },
      }));
      useConnectivityStore.getState().markSynced();
      await writePublicCache(PUBLIC_CACHE_KEYS.settings, mapped);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, settings: 'error' } }));
    }
  },

  fetchBanners: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    const signal = nextCmsSignal('banners');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, banners: 'loading' } }));
    try {
      const raw = await withRetry(
        () => (isAdmin ? adminApi.listBanners() : getBanners({ signal })),
        { retries: 2, signal }
      );
      if (signal.aborted || !Array.isArray(raw)) return;
      const mapped = raw.map(mapBanner);
      set((s) => ({
        banners: mapped,
        resourceStatus: { ...s.resourceStatus, banners: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, banners: mapped.length > 0 },
      }));
      useConnectivityStore.getState().markSynced();
      await writePublicCache(
        PUBLIC_CACHE_KEYS.banners,
        mapped.filter((b) => b.visible)
      );
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, banners: 'error' } }));
    }
  },

  fetchHomepageSections: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    const signal = nextCmsSignal('homepageSections');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, homepageSections: 'loading' } }));
    try {
      const sections = await withRetry(
        () => isAdmin ? adminApi.getHomepage() : getHomepage({ signal }),
        { retries: 2, signal }
      );
      if (signal.aborted || !Array.isArray(sections)) return;
      const mapped = sections
        .map(mapSection)
        .filter((s) => Boolean(s.type))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      set((s) => ({
        homepageSections: mapped,
        resourceStatus: { ...s.resourceStatus, homepageSections: resolveCollectionStatus(mapped) },
        hasCached: {
          ...s.hasCached,
          homepageSections: mapped.length > 0,
        },
      }));
      useConnectivityStore.getState().markSynced();
      await writePublicCache(PUBLIC_CACHE_KEYS.homepageSections, mapped);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, homepageSections: 'error' } }));
    }
  },

  fetchNavigation: async () => {
    const signal = nextCmsSignal('navItems');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, navItems: 'loading' } }));
    try {
      const nav = await withRetry(() => getNavigation({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(nav)) return;
      if (nav.length > 0) {
        set((s) => ({
          navItems: nav as NavItem[],
          resourceStatus: { ...s.resourceStatus, navItems: 'success' },
          hasCached: { ...s.hasCached, navItems: true },
        }));
        await writePublicCache(PUBLIC_CACHE_KEYS.navItems, nav);
      } else {
        set((s) => ({ resourceStatus: { ...s.resourceStatus, navItems: 'empty' } }));
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, navItems: 'error' } }));
    }
  },

  fetchFooter: async () => {
    const signal = nextCmsSignal('footerColumns');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, footerColumns: 'loading' } }));
    try {
      const footer = await withRetry(() => getFooter({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(footer)) return;
      if (footer.length > 0) {
        set((s) => ({
          footerColumns: footer as FooterColumn[],
          resourceStatus: { ...s.resourceStatus, footerColumns: 'success' },
          hasCached: { ...s.hasCached, footerColumns: true },
        }));
        await writePublicCache(PUBLIC_CACHE_KEYS.footerColumns, footer);
      } else {
        set((s) => ({ resourceStatus: { ...s.resourceStatus, footerColumns: 'empty' } }));
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, footerColumns: 'error' } }));
    }
  },

  fetchFabrics: async () => {
    const signal = nextCmsSignal('fabrics');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, fabrics: 'loading' } }));
    try {
      const fabrics = await withRetry(() => getFabrics({ signal }), { retries: 2, signal });
      if (signal.aborted || !Array.isArray(fabrics)) return;
      const mapped = fabrics.map((f: any) => ({ ...f, id: String(f._id || f.id) })) as Fabric[];
      set((s) => ({
        fabrics: mapped,
        resourceStatus: { ...s.resourceStatus, fabrics: resolveCollectionStatus(mapped) },
        hasCached: { ...s.hasCached, fabrics: mapped.length > 0 },
      }));
      await writePublicCache(PUBLIC_CACHE_KEYS.fabrics, mapped);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, fabrics: 'error' } }));
    }
  },

  fetchFabricsBranding: async () => {
    const signal = nextCmsSignal('fabricsBranding');
    set((s) => ({ resourceStatus: { ...s.resourceStatus, fabricsBranding: 'loading' } }));
    try {
      const brandingRes = await withRetry(
        () => api.get('/fabrics/branding', { signal }).then((r) => r.data?.data?.item),
        { retries: 2, signal }
      );
      if (signal.aborted) return;
      if (brandingRes && Object.keys(brandingRes).length > 0) {
        const merged = { ...INITIAL_FABRICS_BRANDING, ...brandingRes };
        set((s) => ({
          fabricsBranding: merged,
          resourceStatus: { ...s.resourceStatus, fabricsBranding: 'success' },
          hasCached: { ...s.hasCached, fabricsBranding: true },
        }));
        await writePublicCache(PUBLIC_CACHE_KEYS.fabricsBranding, merged);
      } else {
        set((s) => ({ resourceStatus: { ...s.resourceStatus, fabricsBranding: 'empty' } }));
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
      set((s) => ({ resourceStatus: { ...s.resourceStatus, fabricsBranding: 'error' } }));
    }
  },

  bootstrap: async (opts) => {
    const isAdmin = Boolean(opts?.admin);
    if (cmsBootstrapPromise && (!isAdmin || cmsBootstrapAdmin)) {
      return cmsBootstrapPromise;
    }
    cmsBootstrapAdmin = isAdmin;
    const run = (async () => {
      set({ loading: true });

    // Stale-while-revalidate: hydrate from IndexedDB cache immediately
    if (!get().cacheHydrated && !isAdmin) {
      const [cSettings, cBanners, cSections, cNav, cFooter, cFabrics, cBranding] = await Promise.all([
        readPublicCache<SiteSettings>(PUBLIC_CACHE_KEYS.settings),
        readPublicCache<Banner[]>(PUBLIC_CACHE_KEYS.banners),
        readPublicCache<HomepageSection[]>(PUBLIC_CACHE_KEYS.homepageSections),
        readPublicCache<NavItem[]>(PUBLIC_CACHE_KEYS.navItems),
        readPublicCache<FooterColumn[]>(PUBLIC_CACHE_KEYS.footerColumns),
        readPublicCache<Fabric[]>(PUBLIC_CACHE_KEYS.fabrics),
        readPublicCache<FabricsBranding>(PUBLIC_CACHE_KEYS.fabricsBranding),
      ]);

      const patch: Partial<CmsState> = { cacheHydrated: true };
      const cachedFlags = { ...get().hasCached };
      if (cSettings?.data) {
        patch.settings = cSettings.data;
        cachedFlags.settings = true;
      }
      if (cBanners && Array.isArray(cBanners.data) && get().banners.length === 0) {
        patch.banners = cBanners.data;
        cachedFlags.banners = cBanners.data.length > 0;
      }
      if (cSections && Array.isArray(cSections.data) && get().homepageSections.length === 0) {
        patch.homepageSections = cSections.data;
        cachedFlags.homepageSections = cSections.data.length > 0;
      }
      if (cNav && Array.isArray(cNav.data) && cNav.data.length > 0) {
        patch.navItems = cNav.data;
        cachedFlags.navItems = true;
      }
      if (cFooter && Array.isArray(cFooter.data) && cFooter.data.length > 0) {
        patch.footerColumns = cFooter.data;
        cachedFlags.footerColumns = true;
      }
      if (cFabrics && Array.isArray(cFabrics.data) && get().fabrics.length === 0) {
        patch.fabrics = cFabrics.data;
        cachedFlags.fabrics = cFabrics.data.length > 0;
      }
      if (cBranding?.data) {
        patch.fabricsBranding = cBranding.data;
        cachedFlags.fabricsBranding = true;
      }
      patch.hasCached = cachedFlags;
      set(patch as any);
    }

    const requiredTasks: Promise<unknown>[] = [
      get().fetchSettings(),
      get().fetchBanners({ admin: isAdmin }),
      get().fetchHomepageSections({ admin: isAdmin }),
      get().fetchNavigation(),
      get().fetchFooter(),
    ];
    const optionalTasks: Promise<unknown>[] = [
      get().fetchFabrics(),
      get().fetchFabricsBranding(),
    ];

    if (isAdmin) {
      optionalTasks.push(get().loadMedia().catch(() => {}));
    }

    const optionalPromise = Promise.allSettled(optionalTasks);
    await Promise.allSettled(requiredTasks);
    set({ initialized: true });
    await optionalPromise;
    set({ loading: false });
    })();
    cmsBootstrapPromise = run.finally(() => {
      if (cmsBootstrapPromise === run) cmsBootstrapPromise = null;
    });
    return cmsBootstrapPromise;
  },

  loadMedia: async () => {
    const items = await adminApi.listMedia();
    set({ media: items.map(mapMedia) });
  },

  saveHomepage: async (sectionsOverride) => {
    const list = sectionsOverride ?? get().homepageSections;
    const payload = list.map((s: any) => ({
      key: s.id,
      type: s.type,
      label: s.label,
      visible: s.visible,
      order: s.order,
      content: s,
    }));
    const saved = await adminApi.saveHomepage(payload);
    const mapped = saved
      .map(mapSection)
      .sort((a: HomepageSection, b: HomepageSection) => (a.order || 0) - (b.order || 0));
    set({ homepageSections: mapped });
    await writePublicCache(PUBLIC_CACHE_KEYS.homepageSections, mapped);
  },

  addSection: async (section) => {
    const local: HomepageSection = { ...section, id: uid('sec'), order: get().homepageSections.length + 1 };
    const next = [...get().homepageSections, local];
    await get().saveHomepage(next);
    const created = get().homepageSections[get().homepageSections.length - 1] ?? local;
    return created;
  },

  updateSection: async (id, patch) => {
    const next = get().homepageSections.map((x) => (x.id === id ? { ...x, ...patch } : x));
    set({ homepageSections: next });
    await get().saveHomepage(next);
  },

  deleteSection: async (id) => {
    const next = get().homepageSections
      .filter((x) => x.id !== id)
      .map((x, i) => ({ ...x, order: i + 1 }));
    await get().saveHomepage(next);
  },

  moveSection: async (id, dir) => {
    const arr = [...get().homepageSections].sort((a, b) => a.order - b.order);
    const i = arr.findIndex((x) => x.id === id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= arr.length) return;
    const [m] = arr.splice(i, 1);
    arr.splice(j, 0, m);
    const next = arr.map((x, idx) => ({ ...x, order: idx + 1 }));
    await get().saveHomepage(next);
  },

  toggleSectionVisibility: async (id) => {
    const next = get().homepageSections.map((x) => (x.id === id ? { ...x, visible: !x.visible } : x));
    await get().saveHomepage(next);
  },

  addBanner: async (banner) => {
    const item = await adminApi.createBanner({
      ...banner,
      active: banner.visible !== false,
    });
    const mapped = mapBanner(item);
    const next = [...get().banners, mapped];
    set({ banners: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.banners,
      next.filter((b) => b.visible)
    );
    return mapped;
  },

  updateBanner: async (id, patch) => {
    const payload: any = { ...patch };
    if (patch.visible !== undefined) payload.active = patch.visible;
    const item = await adminApi.updateBanner(id, payload);
    const mapped = mapBanner(item);
    const next = get().banners.map((b) => (b.id === id ? mapped : b));
    set({ banners: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.banners,
      next.filter((b) => b.visible)
    );
    return mapped;
  },

  deleteBanner: async (id) => {
    await adminApi.deleteBanner(id);
    const next = get().banners.filter((b) => b.id !== id);
    set({ banners: next });
    await writePublicCache(
      PUBLIC_CACHE_KEYS.banners,
      next.filter((b) => b.visible)
    );
  },

  addFabric: async (fabric) => {
    const item = await adminApi.createFabric(fabric);
    const mapped = { ...item, id: String(item._id || item.id) } as Fabric;
    const next = [...get().fabrics, mapped];
    set({ fabrics: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.fabrics, next);
    return mapped;
  },

  updateFabric: async (id, patch) => {
    const item = await adminApi.updateFabric(id, patch);
    const mapped = { ...item, id: String(item._id || item.id) } as Fabric;
    const next = get().fabrics.map((f) => (f.id === id ? mapped : f));
    set({ fabrics: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.fabrics, next);
    return mapped;
  },

  deleteFabric: async (id) => {
    await adminApi.deleteFabric(id);
    const next = get().fabrics.filter((f) => f.id !== id);
    set({ fabrics: next });
    await writePublicCache(PUBLIC_CACHE_KEYS.fabrics, next);
  },

  updateFabricsBranding: async (patch) => {
    const next = { ...get().fabricsBranding, ...patch };
    const res = await api.put('/fabrics/branding', next);
    const saved = { ...INITIAL_FABRICS_BRANDING, ...(res.data?.data?.item || next) };
    set({ fabricsBranding: saved });
    await writePublicCache(PUBLIC_CACHE_KEYS.fabricsBranding, saved);
    return saved;
  },

  addNavItem: async (item) => {
    const local: NavItem = { ...item, id: uid('nav'), order: get().navItems.length + 1 };
    const next = [...get().navItems, local];
    const saved = await adminApi.saveNavigation(next);
    set({ navItems: saved as NavItem[] });
    await writePublicCache(PUBLIC_CACHE_KEYS.navItems, saved);
    return local;
  },

  updateNavItem: async (id, patch) => {
    const next = get().navItems.map((n) => (n.id === id ? { ...n, ...patch } : n));
    set({ navItems: next });
    await adminApi.saveNavigation(next);
    await writePublicCache(PUBLIC_CACHE_KEYS.navItems, next);
  },

  deleteNavItem: async (id) => {
    const next = get().navItems.filter((n) => n.id !== id).map((n, i) => ({ ...n, order: i + 1 }));
    const saved = await adminApi.saveNavigation(next);
    set({ navItems: saved as NavItem[] });
    await writePublicCache(PUBLIC_CACHE_KEYS.navItems, saved);
  },

  moveNavItem: async (id, dir) => {
    const arr = [...get().navItems].sort((a, b) => a.order - b.order);
    const i = arr.findIndex((n) => n.id === id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= arr.length) return;
    const [m] = arr.splice(i, 1);
    arr.splice(j, 0, m);
    const next = arr.map((n, idx) => ({ ...n, order: idx + 1 }));
    const saved = await adminApi.saveNavigation(next);
    set({ navItems: saved as NavItem[] });
    await writePublicCache(PUBLIC_CACHE_KEYS.navItems, saved);
  },

  updateFooterColumns: async (columns) => {
    set({ footerColumns: columns });
    const saved = await adminApi.saveFooter(columns);
    set({ footerColumns: saved as FooterColumn[] });
    await writePublicCache(PUBLIC_CACHE_KEYS.footerColumns, saved);
  },

  addMediaItem: (item) => {
    const mapped = mapMedia(item);
    set((s) => ({ media: [mapped, ...s.media.filter((m) => m.id !== mapped.id)] }));
    return mapped;
  },

  deleteMediaItem: async (id) => {
    await deleteMedia(id);
    set((s) => ({ media: s.media.filter((m) => m.id !== id) }));
  },

  updateSettings: async (patch) => {
    const s = { ...get().settings, ...patch } as any;
    const saved = await adminApi.updateSettings({
      brandName: s.brandName,
      storeName: s.brandName,
      tagline: s.tagline,
      logoText: s.brandName,
      currency: s.currencyCode,
      currencyCode: s.currencyCode,
      currencySymbol: s.currencySymbol,
      supportEmail: s.supportEmail || s.contactEmail,
      supportPhone: s.supportPhone || s.contactPhone,
      whatsappNumber: s.whatsapp || s.supportPhone || s.contactPhone,
      address: s.address,
      city: s.city || s.studioCity,
      deliveryNote: s.deliveryNote,
      shippingFee: s.shippingFee ?? s.flatShippingFee,
      freeShippingThreshold: s.freeShippingThreshold,
      codEnabled: s.codEnabled,
      supportHours: s.supportHours,
      storeEnabled: s.storeEnabled,
      announcementEnabled: s.announcementEnabled,
      announcementText: s.announcementText,
      announcementLink: s.announcementLink,
      socialLinks: {
        instagram: s.instagramHandle || s.instagramUrl || '',
        facebook: s.facebookUrl || '',
        tiktok: s.tiktokHandle || s.tiktokUrl || '',
        youtube: s.youtubeUrl || '',
      },
    });
    const mapped = mapSettings(saved);
    set({ settings: mapped });
    await writePublicCache(PUBLIC_CACHE_KEYS.settings, mapped);
    return mapped;
  },

  updateAdminProfile: (patch) => set((s) => ({ adminProfile: { ...s.adminProfile, ...patch } })),

  resetCms: () => {
    invalidatePublicCache([
      PUBLIC_CACHE_KEYS.homepageSections,
      PUBLIC_CACHE_KEYS.banners,
      PUBLIC_CACHE_KEYS.fabrics,
      PUBLIC_CACHE_KEYS.fabricsBranding,
      PUBLIC_CACHE_KEYS.navItems,
      PUBLIC_CACHE_KEYS.footerColumns,
      PUBLIC_CACHE_KEYS.settings,
    ]).catch(() => {});
    set({
      homepageSections: [],
      banners: [],
      fabrics: [],
      fabricsBranding: INITIAL_FABRICS_BRANDING,
      navItems: INITIAL_NAV_ITEMS,
      footerColumns: INITIAL_FOOTER_COLUMNS,
      media: [],
      settings: INITIAL_SETTINGS,
      adminProfile: INITIAL_ADMIN_PROFILE,
      resourceStatus: { ...INITIAL_CMS_STATUS },
      hasCached: { ...INITIAL_CMS_CACHED },
    });
  },
}));
