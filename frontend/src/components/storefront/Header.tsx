
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { NavItem } from '../../types';
import { cn, formatPrice, getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { BrandLogo } from '../common/BrandLogo';
import { PageLoader, ZLoader } from '../common/ZevranoLoader';

/* Shared classes so every utility icon looks and behaves the same */
const iconBtn =
  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#171717] transition-colors hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C7258] sm:h-11 sm:w-11';
const iconSize = 'h-[19px] w-[19px] sm:h-5 sm:w-5';
const badge =
  'absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9px] font-medium leading-none text-white tabular-nums';
const menuHeading = 'text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B6B6B]';
const menuLink =
  'text-sm text-[#444441] underline-offset-4 transition-colors hover:text-[#171717] hover:underline';

export function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const settings = useCmsStore((s) => s.settings);
  const navItems = useCmsStore((s) => s.navItems);
  const categories = useCatalogStore((s) => s.categories);
  const collections = useCatalogStore((s) => s.collections);
  const products = useCatalogStore((s) => s.products);
  const catalogStatus = useCatalogStore((s) => s.resourceStatus);

  const cart = useShopStore((s) => s.cart);
  const wishlist = useShopStore((s) => s.wishlist);
  const user = useShopStore((s) => s.user);
  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);
  const searchOpen = useShopStore((s) => s.searchOpen);
  const setSearchOpen = useShopStore((s) => s.setSearchOpen);
  const announcementDismissed = useShopStore((s) => s.announcementDismissed);
  const dismissAnnouncement = useShopStore((s) => s.dismissAnnouncement);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const visibleNav = useMemo(
    () => navItems.filter((n) => n.visible).sort((a, b) => a.order - b.order),
    [navItems]
  );

  const navCategories = useMemo(
    () =>
      categories
        .filter((c) => c.enabled && !c.archived && c.showInNav)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  const visibleCollections = useMemo(
    () => collections.filter((c) => c.visible).sort((a, b) => a.displayOrder - b.displayOrder),
    [collections]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        if (p.status !== 'active') return false;
        const cat = categories.find((c) => c.id === p.categoryId);
        return (
          p.title.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          (cat?.name.toLowerCase().includes(q) ?? false) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q))
        );
      })
      .slice(0, 6);
  }, [searchQuery, products, categories]);

  /* Close everything on route change */
  useEffect(() => {
    setMobileOpen(false);
    setActiveMenuId(null);
    setSearchOpen(false);
  }, [pathname, setSearchOpen]);

  /* Focus search input when opened, reset query when closed */
  useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
    setSearchQuery('');
  }, [searchOpen]);

  /* Escape closes any open panel */
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenuId(null);
        setMobileOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [setSearchOpen]);

  /* Lock page scroll while the mobile drawer is open */
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  /* Clear pending timer on unmount */
  useEffect(
    () => () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    },
    []
  );

  const openMega = useCallback((id: string) => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setActiveMenuId(id);
  }, []);

  const scheduleCloseMega = useCallback(() => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setActiveMenuId(null), 140);
  }, []);

  const activeNavItem: NavItem | undefined = visibleNav.find(
    (n) => n.id === activeMenuId && n.hasMegaMenu
  );

  const getCategoriesForDepartment = (dept?: 'men' | 'women' | 'unisex') => {
    if (!dept) return navCategories;
    return navCategories.filter((c) => c.department === dept || c.department === 'unisex');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const showAnnouncement =
    settings.announcementEnabled && settings.announcementText?.trim() && !announcementDismissed;

  return (
    <>
      {/* 1. Slim dismissible announcement bar */}
      {showAnnouncement && (
        <div className="bg-[#171717] text-white">
          <div className="mz-container flex h-9 items-center justify-between gap-2 text-[11px] sm:gap-4 sm:text-xs">
            <span className="hidden whitespace-nowrap text-white/65 md:inline">
              {settings.brandName || 'ZAVRENO'} Studio
            </span>
            <Link
              to={getSafeLink(settings.announcementLink)}
              className="min-w-0 flex-1 truncate text-center text-white/95 transition-opacity hover:opacity-80"
            >
              {settings.announcementText}
            </Link>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="hidden whitespace-nowrap text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline md:inline"
                >
                  Admin
                </Link>
              )}
              <button
                type="button"
                onClick={dismissAnnouncement}
                aria-label="Dismiss announcement"
                className="flex h-7 w-7 items-center justify-center text-white/75 transition-colors hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Sticky navigation */}
      <header
        className="sticky top-0 z-40 border-b border-[#E8E8E5] bg-white/95 backdrop-blur-md"
        onMouseLeave={scheduleCloseMega}
      >
        {/* Mobile: menu | logo (centered) | icons.  Desktop: logo | nav | icons */}
        <div className="mz-container grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 sm:h-[72px] lg:flex lg:h-20 lg:justify-between lg:gap-8">
          {/* Mobile menu trigger */}
          <div className="flex items-center justify-self-start lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className={cn(iconBtn, '-ml-2')}
            >
              <Menu className={iconSize} strokeWidth={1.75} />
            </button>
          </div>

          {/* Logo – bigger (BrandLogo renders its own Link, so don't wrap it in another) */}
          <BrandLogo
            size="lg"
            iconOnly
            className="h-11 w-auto justify-self-center sm:h-12 lg:h-14 lg:justify-self-auto"
          />

          {/* Primary links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 lg:flex xl:gap-10"
          >
            {visibleNav.map((item) => {
              const isActive =
                item.path === '/'
                  ? pathname === '/'
                  : pathname === item.path || pathname.startsWith(`${item.path}/`);
              const open = activeMenuId === item.id;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => (item.hasMegaMenu ? openMega(item.id) : setActiveMenuId(null))}
                  className="relative flex h-20 items-center"
                >
                  <Link
                    to={getSafeLink(item.path)}
                    aria-haspopup={item.hasMegaMenu ? 'true' : undefined}
                    aria-expanded={item.hasMegaMenu ? open : undefined}
                    onFocus={() => item.hasMegaMenu && openMega(item.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors duration-150',
                      isActive || open
                        ? 'border-[#171717] text-[#171717]'
                        : 'border-transparent text-[#444441] hover:text-[#171717]'
                    )}
                  >
                    <span>{item.label}</span>
                    {item.hasMegaMenu && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 text-[#777777] transition-transform duration-150',
                          open && 'rotate-180 text-[#171717]'
                        )}
                      />
                    )}
                  </Link>
                </div>
              );
            })}
          </nav>

          {/* Utility icons */}
          <div className="flex shrink-0 items-center justify-self-end gap-0.5 sm:gap-1">
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="mr-2 hidden h-8 items-center rounded-full border border-[#E8E3DC] bg-[#F5F5F5] px-3 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white lg:inline-flex"
              >
                Admin
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveMenuId(null);
                setSearchOpen(!searchOpen);
              }}
              aria-label="Search products"
              aria-expanded={searchOpen}
              className={iconBtn}
            >
              <Search className={iconSize} strokeWidth={1.75} />
            </button>
            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'My account' : 'Sign in'}
              className={cn(iconBtn, 'hidden sm:flex')}
            >
              <User className={iconSize} strokeWidth={1.75} />
              {user && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 right-2 h-1.5 w-1.5 rounded-full bg-[#8C7258]"
                />
              )}
            </Link>
            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlist.length})`}
              className={cn(iconBtn, 'hidden sm:flex')}
            >
              <Heart className={iconSize} strokeWidth={1.75} />
              {wishlist.length > 0 && <span className={cn(badge, 'bg-[#8C7258]')}>{wishlist.length}</span>}
            </Link>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Shopping bag (${cartCount})`}
              className={cn(iconBtn, '-mr-1 sm:mr-0')}
            >
              <ShoppingBag className={iconSize} strokeWidth={1.75} />
              {cartCount > 0 && <span className={cn(badge, 'bg-[#171717]')}>{cartCount}</span>}
            </button>
          </div>
        </div>

        {/* Desktop mega menu – overlays the page instead of pushing it down */}
        {activeNavItem && (
          <div
            onMouseEnter={() => openMega(activeNavItem.id)}
            onMouseLeave={scheduleCloseMega}
            className="mz-animate-fade-in absolute inset-x-0 top-full hidden border-t border-[#E8E3DC] bg-white shadow-[0_24px_40px_-20px_rgba(23,23,23,0.18)] lg:block"
          >
            <div className="mz-container grid grid-cols-12 gap-8 py-8">
              {activeNavItem.type === 'collection' ? (
                <>
                  <div className="col-span-4 space-y-4">
                    <p className={menuHeading}>Curated Collections</p>
                    <ul className="space-y-3">
                      {visibleCollections.map((col) => (
                        <li key={col.id}>
                          <Link to={`/collections/${col.slug}`} className="group block">
                            <span className="text-sm font-medium text-[#171717] underline-offset-4 group-hover:underline">
                              {col.title}
                            </span>
                            <span className="block text-xs text-[#1F1F1F]">{col.subtitle}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to="/collections"
                      className="inline-block pt-1 text-xs font-medium text-[#111111] underline underline-offset-4"
                    >
                      View all collections
                    </Link>
                  </div>
                  <div className="col-span-8 grid grid-cols-2 gap-4">
                    {visibleCollections.slice(0, 2).map((col) => (
                      <Link
                        key={col.id}
                        to={`/collections/${col.slug}`}
                        className="group relative aspect-[16/10] overflow-hidden rounded-xl bg-[#F5F5F5]"
                      >
                        <BrandImage
                          src={col.image}
                          alt={col.title}
                          preset={col.imagePreset ?? 'top'}
                          className="transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                          <p className="text-[11px] text-white/80">{col.subtitle}</p>
                          <p className="font-display text-base font-medium">{col.title}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="col-span-3 space-y-4">
                    <p className={menuHeading}>Shop {activeNavItem.label}</p>
                    <ul className="space-y-2.5">
                      <li>
                        <Link
                          to={activeNavItem.path}
                          className="text-sm font-medium text-[#171717] underline-offset-4 hover:underline"
                        >
                          All {activeNavItem.label}
                        </Link>
                      </li>
                      {getCategoriesForDepartment(activeNavItem.department)
                        .slice(0, 6)
                        .map((cat) => (
                          <li key={cat.id}>
                            <Link
                              to={`/category/${cat.slug}?dept=${activeNavItem.department ?? 'all'}`}
                              className={menuLink}
                            >
                              {cat.name}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                  <div className="col-span-3 space-y-4">
                    <p className={menuHeading}>Featured Edits</p>
                    <ul className="space-y-2.5">
                      <li>
                        <Link
                          to={`/shop?dept=${activeNavItem.department ?? 'all'}&sort=newest`}
                          className={menuLink}
                        >
                          New Arrivals
                        </Link>
                      </li>
                      {visibleCollections.slice(0, 3).map((col) => (
                        <li key={col.id}>
                          <Link to={`/collections/${col.slug}`} className={menuLink}>
                            {col.title}
                          </Link>
                        </li>
                      ))}
                      <li>
                        <Link to="/size-guide" className={menuLink}>
                          Size Guide
                        </Link>
                      </li>
                    </ul>
                  </div>
                  <div className="col-span-6 grid grid-cols-2 gap-4">
                    {visibleCollections.slice(0, 2).map((col) => (
                      <Link
                        key={col.id}
                        to={`/collections/${col.slug}`}
                        className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[#F5F5F5]"
                      >
                        <BrandImage
                          src={col.image}
                          alt={col.title}
                          preset={col.imagePreset ?? 'top'}
                          className="transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                        <div className="absolute bottom-3 left-4 text-white">
                          <p className="text-[10px] uppercase tracking-wider text-white/80">
                            {col.subtitle}
                          </p>
                          <p className="font-display text-sm font-medium">{col.title}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Search panel – also overlays the page */}
        {searchOpen && (
          <div className="mz-animate-fade-in absolute inset-x-0 top-full max-h-[80vh] overflow-y-auto border-t border-[#E8E3DC] bg-white shadow-[0_24px_40px_-20px_rgba(23,23,23,0.18)]">
            <div className="mz-container py-5 sm:py-6">
              <form onSubmit={handleSearchSubmit} role="search" className="flex items-center gap-3">
                <Search className="h-4 w-4 shrink-0 text-[#1F1F1F]" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, categories, or colors"
                  aria-label="Search products"
                  className="w-full border-b border-[#E8E3DC] bg-transparent py-2 text-base text-[#171717] placeholder:text-[#777777] focus:border-[#171717] focus:outline-none sm:text-sm"
                />
                {searchQuery && catalogStatus.products === 'loading' && (
                  <ZLoader size="xs" variant="inline" label="Searching" />
                )}
                {searchQuery && (
                  <button
                    type="submit"
                    className="h-9 shrink-0 rounded-full bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#8C7258]"
                  >
                    Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#77736D] hover:bg-[#F5F5F5] hover:text-[#171717]"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>

              {!searchQuery.trim() ? (
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-[#1F1F1F]">
                  <span className="mr-1">Browse</span>
                  {navCategories.slice(0, 6).map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      className="rounded-full border border-[#E8E3DC] bg-[#F7F7F7] px-3 py-1.5 text-[#171717] transition-colors hover:border-[#171717]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                  <Link
                    to="/shop"
                    className="rounded-full bg-[#171717] px-3 py-1.5 text-white transition-colors hover:bg-[#8C7258]"
                  >
                    All products
                  </Link>
                </div>
              ) : catalogStatus.products === 'loading' && products.length === 0 ? (
                <div className="mt-5">
                  <PageLoader variant="inline" delayMs={0} label="Searching ZAVRENO catalog…" />
                </div>
              ) : searchResults.length === 0 ? (
                <p className="mt-5 text-sm text-[#1F1F1F]">
                  Nothing matched &ldquo;{searchQuery}&rdquo;. Try a different word or{' '}
                  <Link to="/shop" className="text-[#171717] underline underline-offset-4">
                    browse all products
                  </Link>
                  .
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {searchResults.map((product) => (
                    <Link key={product.id} to={`/product/${product.slug}`} className="group block">
                      <div className="aspect-[3/4] overflow-hidden rounded-xl bg-[#F5F5F5]">
                        <BrandImage
                          src={product.images[0]?.url}
                          alt={product.title}
                          preset={product.images[0]?.preset ?? 'center'}
                          tone={product.images[0]?.tone ?? 'natural'}
                          className="transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <p className="mt-2 truncate text-xs font-medium text-[#171717]">
                        {product.title}
                      </p>
                      <p className="text-xs tabular-nums text-[#1F1F1F]">
                        {formatPrice(product.salePrice ?? product.price, settings)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div
          className="mz-animate-fade-in fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-[320px] flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[#E8E3DC] px-4">
              <BrandLogo size="lg" iconOnly className="h-10 w-auto" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className={cn(iconBtn, '-mr-2')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mz-scroll flex-1 overflow-y-auto px-4 py-3">
              <ul className="divide-y divide-[#E8E3DC]">
                {visibleNav.map((item) => {
                  const hasChildren = item.hasMegaMenu;
                  const expanded = expandedMobileId === item.id;
                  return (
                    <li key={item.id} className="py-1">
                      <div className="flex items-center justify-between">
                        <Link
                          to={getSafeLink(item.path)}
                          className="flex-1 py-3 text-[15px] font-medium text-[#171717]"
                        >
                          {item.label}
                        </Link>
                        {hasChildren && (
                          <button
                            type="button"
                            onClick={() => setExpandedMobileId(expanded ? null : item.id)}
                            aria-label={`Toggle ${item.label} menu`}
                            aria-expanded={expanded}
                            className="flex h-11 w-11 items-center justify-center text-[#1F1F1F]"
                          >
                            <ChevronDown
                              className={cn(
                                'h-4 w-4 transition-transform duration-150',
                                expanded && 'rotate-180'
                              )}
                            />
                          </button>
                        )}
                      </div>
                      {hasChildren && expanded && (
                        <ul className="space-y-0.5 pb-3 pl-3">
                          {item.type === 'collection' ? (
                            visibleCollections.map((col) => (
                              <li key={col.id}>
                                <Link
                                  to={`/collections/${col.slug}`}
                                  className="block py-2 text-sm text-[#77736D] hover:text-[#171717]"
                                >
                                  {col.title}
                                </Link>
                              </li>
                            ))
                          ) : (
                            <>
                              <li>
                                <Link
                                  to={item.path}
                                  className="block py-2 text-sm font-medium text-[#111111]"
                                >
                                  All {item.label}
                                </Link>
                              </li>
                              {getCategoriesForDepartment(item.department)
                                .slice(0, 6)
                                .map((cat) => (
                                  <li key={cat.id}>
                                    <Link
                                      to={`/category/${cat.slug}?dept=${item.department ?? 'all'}`}
                                      className="block py-2 text-sm text-[#77736D] hover:text-[#171717]"
                                    >
                                      {cat.name}
                                    </Link>
                                  </li>
                                ))}
                            </>
                          )}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 space-y-1 border-t border-[#E8E3DC] pt-4 text-sm">
                <Link to={user ? '/account' : '/login'} className="block py-2 text-[#444441]">
                  {user ? `Account (${user.name})` : 'Sign in or register'}
                </Link>
                <Link to="/wishlist" className="block py-2 text-[#444441]">
                  Wishlist ({wishlist.length})
                </Link>
                <Link to="/size-guide" className="block py-2 text-[#444441]">
                  Size guide
                </Link>
                {user?.role === 'admin' && (
                  <Link to="/admin" className="block py-2 font-medium text-[#111111]">
                    Admin dashboard
                  </Link>
                )}
              </div>
            </div>

            <div className="border-t border-[#E8E3DC] bg-[#F5F5F5] px-4 py-3 text-[11px] text-[#1F1F1F]">
              {settings.brandName || 'ZAVRENO'} Contemporary Apparel
            </div>
          </div>
        </div>
      )}
    </>
  );
}
