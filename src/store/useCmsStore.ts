import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { INITIAL_MEDIA_LIBRARY } from '../data/assets';
import {
  INITIAL_ADMIN_PROFILE,
  INITIAL_BANNERS,
  INITIAL_FABRICS,
  INITIAL_FABRICS_BRANDING,
  INITIAL_FOOTER_COLUMNS,
  INITIAL_HOMEPAGE_SECTIONS,
  INITIAL_NAV_ITEMS,
  INITIAL_SETTINGS,
} from '../data/seed';
import type {
  AdminProfile,
  Banner,
  Fabric,
  FabricsBranding,
  FooterColumn,
  HomepageSection,
  MediaItem,
  NavItem,
  SiteSettings,
} from '../types';
import { slugify, uid } from '../utils/format';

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

  // Homepage builder
  addSection: (section: Omit<HomepageSection, 'id' | 'order'>) => HomepageSection;
  updateSection: (id: string, patch: Partial<HomepageSection>) => void;
  deleteSection: (id: string) => void;
  moveSection: (id: string, direction: 'up' | 'down') => void;
  toggleSectionVisibility: (id: string) => void;

  // Banners
  addBanner: (banner: Omit<Banner, 'id'>) => Banner;
  updateBanner: (id: string, patch: Partial<Banner>) => void;
  deleteBanner: (id: string) => void;

  // Fabrics & Branding
  addFabric: (fabric: Omit<Fabric, 'id'>) => Fabric;
  updateFabric: (id: string, patch: Partial<Fabric>) => void;
  deleteFabric: (id: string) => void;
  updateFabricsBranding: (patch: Partial<FabricsBranding>) => void;

  // Navigation
  addNavItem: (item: Omit<NavItem, 'id' | 'order'>) => NavItem;
  updateNavItem: (id: string, patch: Partial<NavItem>) => void;
  deleteNavItem: (id: string) => void;
  moveNavItem: (id: string, direction: 'up' | 'down') => void;
  updateFooterColumns: (columns: FooterColumn[]) => void;

  // Media
  addMediaItem: (item: Omit<MediaItem, 'id' | 'createdAt'>) => MediaItem;
  deleteMediaItem: (id: string) => void;

  // Settings & profile
  updateSettings: (patch: Partial<SiteSettings>) => void;
  updateAdminProfile: (patch: Partial<AdminProfile>) => void;

  resetCms: () => void;
}

export const useCmsStore = create<CmsState>()(
  persist(
    (set, get) => ({
      homepageSections: INITIAL_HOMEPAGE_SECTIONS,
      banners: INITIAL_BANNERS,
      fabrics: INITIAL_FABRICS,
      fabricsBranding: INITIAL_FABRICS_BRANDING,
      navItems: INITIAL_NAV_ITEMS,
      footerColumns: INITIAL_FOOTER_COLUMNS,
      media: INITIAL_MEDIA_LIBRARY,
      settings: INITIAL_SETTINGS,
      adminProfile: INITIAL_ADMIN_PROFILE,

      addSection: (section) => {
        const sorted = [...get().homepageSections].sort((a, b) => a.order - b.order);
        const created: HomepageSection = {
          ...section,
          id: uid('sec'),
          order: sorted.length + 1,
        };
        set({ homepageSections: [...sorted, created] });
        return created;
      },

      updateSection: (id, patch) => {
        set((state) => ({
          homepageSections: state.homepageSections.map((s) =>
            s.id === id ? { ...s, ...patch } : s
          ),
        }));
      },

      deleteSection: (id) => {
        set((state) => ({
          homepageSections: state.homepageSections
            .filter((s) => s.id !== id)
            .sort((a, b) => a.order - b.order)
            .map((s, idx) => ({ ...s, order: idx + 1 })),
        }));
      },

      moveSection: (id, direction) => {
        const sorted = [...get().homepageSections].sort((a, b) => a.order - b.order);
        const index = sorted.findIndex((s) => s.id === id);
        if (index === -1) return;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= sorted.length) return;
        const [moved] = sorted.splice(index, 1);
        sorted.splice(targetIndex, 0, moved);
        set({
          homepageSections: sorted.map((s, idx) => ({ ...s, order: idx + 1 })),
        });
      },

      toggleSectionVisibility: (id) => {
        set((state) => ({
          homepageSections: state.homepageSections.map((s) =>
            s.id === id ? { ...s, visible: !s.visible } : s
          ),
        }));
      },

      addBanner: (banner) => {
        const created: Banner = { ...banner, id: uid('ban') };
        set((state) => ({ banners: [...state.banners, created] }));
        return created;
      },

      updateBanner: (id, patch) => {
        set((state) => ({
          banners: state.banners.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        }));
      },

      deleteBanner: (id) => {
        set((state) => ({ banners: state.banners.filter((b) => b.id !== id) }));
      },

      addFabric: (fabric) => {
        const baseSlug = fabric.slug ? slugify(fabric.slug) : slugify(fabric.name);
        const existing = new Set(get().fabrics.map((f) => f.slug));
        let uniqueSlug = baseSlug || uid('fabric');
        let counter = 2;
        while (existing.has(uniqueSlug)) {
          uniqueSlug = `${baseSlug}-${counter}`;
          counter += 1;
        }
        const created: Fabric = {
          ...fabric,
          id: uid('fab'),
          slug: uniqueSlug,
        };
        set((state) => ({ fabrics: [...state.fabrics, created] }));
        return created;
      },

      updateFabric: (id, patch) => {
        set((state) => ({
          fabrics: state.fabrics.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        }));
      },

      deleteFabric: (id) => {
        set((state) => ({
          fabrics: state.fabrics.filter((f) => f.id !== id),
        }));
      },

      updateFabricsBranding: (patch) => {
        set((state) => ({
          fabricsBranding: { ...state.fabricsBranding, ...patch },
        }));
      },

      addNavItem: (item) => {
        const sorted = [...get().navItems].sort((a, b) => a.order - b.order);
        const created: NavItem = { ...item, id: uid('nav'), order: sorted.length + 1 };
        set({ navItems: [...sorted, created] });
        return created;
      },

      updateNavItem: (id, patch) => {
        set((state) => ({
          navItems: state.navItems.map((n) => (n.id === id ? { ...n, ...patch } : n)),
        }));
      },

      deleteNavItem: (id) => {
        set((state) => ({
          navItems: state.navItems
            .filter((n) => n.id !== id)
            .sort((a, b) => a.order - b.order)
            .map((n, idx) => ({ ...n, order: idx + 1 })),
        }));
      },

      moveNavItem: (id, direction) => {
        const sorted = [...get().navItems].sort((a, b) => a.order - b.order);
        const index = sorted.findIndex((n) => n.id === id);
        if (index === -1) return;
        const target = direction === 'up' ? index - 1 : index + 1;
        if (target < 0 || target >= sorted.length) return;
        const [moved] = sorted.splice(index, 1);
        sorted.splice(target, 0, moved);
        set({ navItems: sorted.map((n, idx) => ({ ...n, order: idx + 1 })) });
      },

      updateFooterColumns: (columns) => set({ footerColumns: columns }),

      addMediaItem: (item) => {
        const created: MediaItem = {
          ...item,
          id: uid('media'),
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((state) => ({ media: [created, ...state.media] }));
        return created;
      },

      deleteMediaItem: (id) => {
        set((state) => ({ media: state.media.filter((m) => m.id !== id) }));
      },

      updateSettings: (patch) => {
        set((state) => ({ settings: { ...state.settings, ...patch } }));
      },

      updateAdminProfile: (patch) => {
        set((state) => ({ adminProfile: { ...state.adminProfile, ...patch } }));
      },

      resetCms: () =>
        set({
          homepageSections: INITIAL_HOMEPAGE_SECTIONS,
          banners: INITIAL_BANNERS,
          fabrics: INITIAL_FABRICS,
          fabricsBranding: INITIAL_FABRICS_BRANDING,
          navItems: INITIAL_NAV_ITEMS,
          footerColumns: INITIAL_FOOTER_COLUMNS,
          media: INITIAL_MEDIA_LIBRARY,
          settings: INITIAL_SETTINGS,
          adminProfile: INITIAL_ADMIN_PROFILE,
        }),
    }),
    {
      name: 'muzave-cms-v2',
      version: 4,
      migrate: (persistedState: unknown) => {
        const state = (persistedState as Partial<CmsState>) ?? {};
        const existingBanners = Array.isArray(state.banners) ? state.banners : INITIAL_BANNERS;
        const hasFabricsBanners = existingBanners.some((b) => b.location === 'fabrics_page');
        const nextBanners = hasFabricsBanners
          ? existingBanners
          : [
              ...existingBanners,
              ...INITIAL_BANNERS.filter((b) => b.location === 'fabrics_page'),
            ];

        const existingNav = Array.isArray(state.navItems) ? state.navItems : INITIAL_NAV_ITEMS;
        const hasFabricsNav = existingNav.some((n) => n.path === '/fabrics');
        const nextNav = hasFabricsNav
          ? existingNav
          : [
              ...existingNav.filter((n) => n.path !== '/about'),
              {
                id: 'nav-fabrics',
                label: 'Fabrics',
                path: '/fabrics',
                type: 'custom' as const,
                visible: true,
                order: existingNav.length,
              },
              ...existingNav
                .filter((n) => n.path === '/about')
                .map((n) => ({ ...n, order: existingNav.length + 1 })),
            ];

        const seedFabricMap = new Map(INITIAL_FABRICS.map((f) => [f.id, f]));
        const persistedFabrics =
          Array.isArray(state.fabrics) && state.fabrics.length > 0
            ? state.fabrics.map((f, idx) => {
                const seedMatch = seedFabricMap.get(f.id);
                return {
                  ...f,
                  price: typeof f.price === 'number' && f.price > 0 ? f.price : seedMatch?.price ?? 5500,
                  salePrice:
                    typeof f.salePrice === 'number' && f.salePrice > 0
                      ? f.salePrice
                      : seedMatch?.salePrice,
                  approvedForHome:
                    typeof f.approvedForHome === 'boolean'
                      ? f.approvedForHome
                      : seedMatch?.approvedForHome ?? idx < 2,
                };
              })
            : INITIAL_FABRICS;

        const existingIds = new Set(persistedFabrics.map((f) => f.id));
        const missingSeeds = INITIAL_FABRICS.filter((sf) => !existingIds.has(sf.id));
        const nextFabrics =
          persistedFabrics.length < 8 && missingSeeds.length > 0
            ? [...persistedFabrics, ...missingSeeds]
            : persistedFabrics;

        return {
          ...state,
          banners: nextBanners,
          fabrics: nextFabrics,
          fabricsBranding: state.fabricsBranding ?? INITIAL_FABRICS_BRANDING,
          navItems: nextNav,
        };
      },
      partialize: (state) => ({
        ...state,
        // Avoid persisting ephemeral blob: URLs that expire across page reloads
        media: state.media.filter((m) => !m.url.startsWith('blob:')),
      }),
    }
  )
);
