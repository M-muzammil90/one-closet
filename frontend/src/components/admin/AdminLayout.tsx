import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  MessageSquare,
  Navigation,
  Package,
  PanelTop,
  Ruler,
  Scissors,
  Settings,
  ShoppingCart,
  Tag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import { recordActivity } from '../../services/auth.service';
import {
  ADMIN_IDLE_EXPIRED_MESSAGE,
  createAdminIdleTracker,
  DEFAULT_ADMIN_IDLE_TIMEOUT_MS,
  subscribeAuthEvents,
} from '../../utils/authSync';
import { cn } from '../../utils/format';
import { ToastContainer } from '../common/ToastContainer';
import { BrandLogo } from '../common/BrandLogo';
import { PageLoader } from '../common/ZevranoLoader';
import { Seo } from '../common/Seo';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package, end: false },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree, end: false },
      { to: '/admin/collections', label: 'Collections', icon: Layers, end: false },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, end: false },
    ],
  },
  {
    label: 'Sales',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, end: false },
      { to: '/admin/customers', label: 'Customers', icon: Users, end: false },
      { to: '/admin/coupons', label: 'Coupons', icon: Tag, end: false },
      { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare, end: false },
    ],
  },
  {
    label: 'Storefront',
    items: [
      { to: '/admin/homepage', label: 'Homepage Builder', icon: LayoutTemplate, end: false },
      { to: '/admin/banners', label: 'Banner Manager', icon: PanelTop, end: false },
      { to: '/admin/fabrics', label: 'Fabrics & Slider', icon: Scissors, end: false },
      { to: '/admin/navigation', label: 'Navigation', icon: Navigation, end: false },
      { to: '/admin/size-guides', label: 'Size Guides', icon: Ruler, end: false },
      { to: '/admin/media', label: 'Media Library', icon: ImageIcon, end: false },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/admin/settings', label: 'Website Settings', icon: Settings, end: false },
      { to: '/admin/settings/profile', label: 'Admin Profile', icon: UserCog, end: false },
    ],
  },
] as const;

const ROUTE_TITLES: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/products': 'Products',
  '/admin/products/new': 'Add Product',
  '/admin/categories': 'Categories',
  '/admin/collections': 'Collections',
  '/admin/inventory': 'Inventory',
  '/admin/orders': 'Orders',
  '/admin/customers': 'Customers',
  '/admin/homepage': 'Homepage Builder',
  '/admin/banners': 'Banner Manager',
  '/admin/fabrics': 'Fabrics & Slider',
  '/admin/navigation': 'Navigation Manager',
  '/admin/size-guides': 'Size Guide Manager',
  '/admin/coupons': 'Coupons',
  '/admin/reviews': 'Reviews',
  '/admin/media': 'Media Library',
  '/admin/settings': 'Website Settings',
  '/admin/settings/profile': 'Admin Profile',
  '/admin/profile': 'Admin Profile',
};

function getBreadcrumbTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.includes('/admin/products/') && pathname.endsWith('/edit')) return 'Edit Product';
  if (pathname.startsWith('/admin/orders/')) return 'Order Details';
  return 'Admin';
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const bootstrapCms = useCmsStore((s) => s.bootstrap);
  const cmsLoading = useCmsStore((s) => s.loading);
  const bootstrapCatalog = useCatalogStore((s) => s.bootstrap);
  const catalogLoading = useCatalogStore((s) => s.loading);
  const user = useShopStore((s) => s.user);
  const authReady = useShopStore((s) => s.authReady);
  const logout = useShopStore((s) => s.logout);
  const expireAdminSession = useShopStore((s) => s.expireAdminSession);
  const sessionExpiredMessage = useShopStore((s) => s.sessionExpiredMessage);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (authReady && user?.role === 'admin') {
      bootstrapCatalog({ admin: true }).catch(() => {});
      bootstrapCms({ admin: true }).catch(() => {});
    }
  }, [authReady, user?.role, bootstrapCatalog, bootstrapCms]);

  useEffect(() => {
    if (!authReady || user?.role !== 'admin') return;
    let active = true;
    const tracker = createAdminIdleTracker({
      timeoutMs: DEFAULT_ADMIN_IDLE_TIMEOUT_MS,
      onSyncActivity: () => {
        recordActivity().catch(() => {
          // 401 ADMIN_SESSION_IDLE_EXPIRED is handled centrally by api.ts interceptor
        });
      },
      onExpire: () => {
        if (!active) return;
        void expireAdminSession(ADMIN_IDLE_EXPIRED_MESSAGE);
      },
    });
    tracker.start();

    const unsubscribe = subscribeAuthEvents((msg) => {
      if (msg.type === 'ADMIN_ACTIVITY') {
        tracker.syncFromExternalTab(msg.ts);
      }
    });

    // Validate backend session on initial admin mount without counting as interaction
    recordActivity().catch(() => {});

    return () => {
      active = false;
      tracker.stop();
      unsubscribe();
    };
  }, [authReady, user?.role, expireAdminSession]);

  if (!authReady) {
    return (
      <>
        <Seo title="Admin Studio" description="Private admin area." noindex />
        <div className="flex min-h-screen items-center justify-center bg-[#F7F7F4] p-6">
        <PageLoader variant="panel" delayMs={0} label="Verifying Studio Session" className="w-full max-w-sm" />
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{
          from: pathname,
          ...(sessionExpiredMessage ? { sessionExpiredMessage } : {}),
        }}
        replace
      />
    );
  }

  if (user.role !== 'admin') {
    return (
      <>
        <Seo title="Admin Access Required" description="Private admin area." noindex />
        <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-[#8B2E2E]">403 Forbidden</p>
        <h1 className="mt-2 font-display text-2xl font-medium text-[#171717]">Admin Access Required</h1>
        <p className="mt-2 max-w-md text-sm text-[#666663]">
          Your account ({user.email}) does not have administrator permissions.
        </p>
        <div className="mt-6 flex gap-3">
          <Link to="/" className="inline-flex h-10 items-center bg-[#171717] px-5 text-xs font-medium text-white">
            Return to Storefront
          </Link>
          <Link to="/account" className="inline-flex h-10 items-center border border-[#E8E8E5] px-5 text-xs font-medium text-[#171717]">
            My Account
          </Link>
        </div>
      </div>
      </>
    );
  }

  const currentTitle = getBreadcrumbTitle(pathname);

  const initials = (user.name || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sidebarContent = (isCollapsed = false) => (
    <div className="flex h-full flex-col border-r border-[#E6E6E1] bg-white">
      <div className={cn('flex h-16 items-center border-b border-[#ECECE7] px-4', isCollapsed ? 'justify-center' : 'justify-between')}>
        <BrandLogo to="/admin" size="sm" iconOnly={isCollapsed} className="min-w-0" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#171717] hover:bg-[#F5F5F2] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className={cn('mz-scroll flex-1 space-y-5 overflow-y-auto py-5', isCollapsed ? 'px-2' : 'px-3.5')}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A8A84]">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      title={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center rounded-xl py-2 text-[13px] transition-all whitespace-nowrap',
                          isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3',
                          isActive
                            ? 'bg-[#171717] font-medium text-white shadow-xs'
                            : 'text-[#444441] hover:bg-[#F5F5F2] hover:text-[#171717]'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn('border-t border-[#ECECE7] bg-[#FAFAF8] space-y-2', isCollapsed ? 'p-2' : 'p-3.5')}>
        {!isCollapsed ? (
          <>
            <Link
              to="/admin/settings/profile"
              className="flex items-center gap-2.5 rounded-xl border border-[#E8E8E5] bg-white p-2.5 transition-colors hover:border-[#D4D6CE]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#343B2E] text-[11px] font-semibold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#171717]">{user.name}</p>
                <p className="truncate text-[10px] text-[#666663]">{user.email}</p>
              </div>
            </Link>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                className="flex-1 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-[#8B2E2E] transition-colors hover:bg-[#FDF5F5]"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                className="hidden rounded-lg px-2 py-1 text-[11px] font-medium text-[#666663] hover:bg-[#ECECE7] hover:text-[#171717] lg:inline-flex"
              >
                Collapse
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-9 w-full items-center justify-center rounded-lg text-[11px] font-semibold text-[#171717] hover:bg-[#ECECE7]"
          >
            »
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Seo title="Admin Studio" description="Private admin area." noindex />
      <div className="flex min-h-svh bg-[#F7F7F4] text-[#171717]">
      <PageLoader
        active={catalogLoading || cmsLoading}
        variant="top-bar"
        label="Syncing Studio Data"
        delayMs={150}
      />
      {/* Desktop sidebar */}
      <aside className={cn('hidden shrink-0 self-stretch transition-all duration-200 lg:block', sidebarCollapsed ? 'w-[74px]' : 'w-64')}>
        <div className="sticky top-0 h-svh">{sidebarContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] lg:hidden mz-animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="h-full w-64 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {sidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-0 z-30 flex h-16 border-b border-[#E6E6E1] bg-white/95 px-4 backdrop-blur-sm lg:px-8">
          <div className="mx-auto flex min-w-0 w-full max-w-[1320px] items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="flex h-9 w-9 -ml-1.5 items-center justify-center rounded-full text-[#171717] hover:bg-[#F5F5F2] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo to="/admin" size="sm" responsive />
            <div className="hidden min-w-0 items-center gap-2 text-xs text-[#666663] lg:flex">
              <Link to="/admin" className="hidden hover:text-[#171717] sm:inline whitespace-nowrap">
                Admin
              </Link>
              <span className="hidden sm:inline text-[#C8C8C2]">/</span>
              <span className="truncate font-display text-sm font-semibold text-[#171717] sm:text-base">
                {currentTitle}
              </span>
            </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#D8E1D0] bg-[#F1F4EE] px-3 py-1 text-[11px] font-medium text-[#343B2E] md:inline-flex whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4B6B3B]" />
              MongoDB Atlas · Live
            </span>
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E2DD] bg-white px-4 text-xs font-medium text-[#171717] whitespace-nowrap transition-colors hover:border-[#171717]"
            >
              View Storefront
              <ExternalLink className="h-3 w-3" />
            </Link>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto min-w-0 w-full max-w-[1320px]">
            <Outlet />
          </div>
        </main>
      </div>
      <ToastContainer />
      </div>
    </>
  );
}
