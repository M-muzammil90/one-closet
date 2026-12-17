import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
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
import { cn } from '../../utils/format';
import { ToastContainer } from '../common/ToastContainer';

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
      { to: '/admin/homepage-builder', label: 'Homepage Builder', icon: LayoutTemplate, end: false },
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
      { to: '/admin/profile', label: 'Admin Profile', icon: UserCog, end: false },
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
  '/admin/homepage-builder': 'Homepage Builder',
  '/admin/banners': 'Banner Manager',
  '/admin/fabrics': 'Fabrics & Slider',
  '/admin/navigation': 'Navigation Manager',
  '/admin/size-guides': 'Size Guide Manager',
  '/admin/coupons': 'Coupons',
  '/admin/reviews': 'Reviews',
  '/admin/media': 'Media Library',
  '/admin/settings': 'Website Settings',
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const settings = useCmsStore((s) => s.settings);
  const adminProfile = useCmsStore((s) => s.adminProfile);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const currentTitle = getBreadcrumbTitle(pathname);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#F5F5F2] border-r border-[#E8E8E5]">
      <div className="flex h-14 items-center justify-between border-b border-[#E8E8E5] px-5">
        <Link
          to="/admin"
          className="font-display text-sm font-semibold tracking-[0.22em] text-[#171717] whitespace-nowrap"
        >
          {settings.brandName || 'MUZAVE'}
        </Link>
        <span className="text-[11px] text-[#666663] hidden lg:inline">Studio</span>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="flex h-8 w-8 items-center justify-center text-[#171717] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5 mz-scroll">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#666663]">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 px-2.5 py-2 text-[13px] transition-colors whitespace-nowrap',
                          isActive
                            ? 'bg-[#171717] font-medium text-white'
                            : 'text-[#3A3A38] hover:bg-[#ECECE7] hover:text-[#171717]'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E8E8E5] p-3">
        <Link
          to="/admin/profile"
          className="block px-2.5 py-2 transition-colors hover:bg-[#ECECE7]"
        >
          <p className="truncate text-xs font-medium text-[#171717]">{adminProfile.name}</p>
          <p className="truncate text-[11px] text-[#666663]">Local demo state</p>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-white text-[#171717]">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden mz-animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E8E8E5] bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="flex h-9 w-9 -ml-2 items-center justify-center text-[#171717] hover:bg-[#F5F5F2] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs text-[#666663]">
              <Link to="/admin" className="hidden hover:text-[#171717] sm:inline whitespace-nowrap">
                Admin
              </Link>
              <span className="hidden sm:inline">/</span>
              <span className="truncate text-sm font-medium text-[#171717]">{currentTitle}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            <span className="hidden text-xs text-[#666663] md:inline whitespace-nowrap">
              Frontend-only · Local browser storage
            </span>
            <Link
              to="/"
              className="inline-flex h-8 items-center gap-1.5 border border-[#E8E8E5] px-3 text-xs font-medium text-[#171717] whitespace-nowrap transition-colors hover:border-[#171717]"
            >
              View Storefront
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </header>

        <main className="flex-1 bg-[#FFFFFF] p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-[1280px]">
            <Outlet />
          </div>
        </main>
      </div>
      <ToastContainer />
    </div>
  );
}
