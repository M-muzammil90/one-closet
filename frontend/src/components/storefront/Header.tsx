import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { NavItem } from '../../types';
import { cn, formatPrice, getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { BrandLogo } from '../common/BrandLogo';
import { PageLoader, ZLoader } from '../common/ZevranoLoader';

const iconBtn =
  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#171717] transition-colors hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]';
const iconSize = 'h-5 w-5';
const badge =
  'absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9px] font-medium leading-none text-white tabular-nums';
const menuHeading = 'border-b border-[#EEEEEE] pb-3 text-sm font-semibold text-[#171717]';
const menuLink =
  'text-sm text-[#444441] underline-offset-4 transition-colors hover:text-[#171717] hover:underline';
const overlay =
  'mz-animate-fade-in absolute inset-x-0 top-full border-t border-[#EEEEEE] bg-white shadow-[0_24px_40px_-20px_rgba(23,23,23,0.18)]';
const chip = 'rounded-full px-3 py-1.5 transition-colors';
const mobileSubLink = 'block py-2 text-sm text-[#77736D] hover:text-[#171717]';
const drawerLink = 'block py-2 text-[#444441]';

export function Header() {
  const { pathname, search } = useLocation();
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
  const [scrolled, setScrolled] = useState(false);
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
        return [p.title, p.department, p.fabric, cat?.name ?? '', ...p.colors.map((c) => c.name)].some(
          (text) => text.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [searchQuery, products, categories]);

  useEffect(() => {
    setMobileOpen(false);
    setActiveMenuId(null);
    setSearchOpen(false);
  }, [pathname, search, setSearchOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
    setSearchQuery('');
  }, [searchOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setActiveMenuId(null);
      setMobileOpen(false);
      setSearchOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [setSearchOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  const openMega = useCallback(
    (id: string) => {
      clearCloseTimer();
      setActiveMenuId(id);
    },
    [clearCloseTimer]
  );

  const scheduleCloseMega = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => setActiveMenuId(null), 140);
  }, [clearCloseTimer]);

  const activeNavItem: NavItem | undefined = visibleNav.find(
    (n) => n.id === activeMenuId && n.hasMegaMenu
  );

  const categoriesFor = (dept?: 'men' | 'women' | 'unisex') =>
    (dept
      ? navCategories.filter((c) => c.department === dept || c.department === 'unisex')
      : navCategories
    ).slice(0, 6);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const collectionCards = (aspect: string) =>
    visibleCollections.slice(0, 2).map((col) => (
      <Link
        key={col.id}
        to={`/collections/${col.slug}`}
        className={cn('group relative overflow-hidden rounded-xl bg-[#F5F5F5]', aspect)}
      >
        <BrandImage
          src={col.image}
          alt={col.title}
          preset={col.imagePreset ?? 'top'}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <p className="text-xs text-white/80">{col.subtitle}</p>
          <p className="font-display text-base font-medium">{col.title}</p>
        </div>
      </Link>
    ));

  const showAnnouncement =
    settings.announcementEnabled && settings.announcementText?.trim() && !announcementDismissed;

  return (
    <>
      {showAnnouncement && (
        <div className="border-b border-[#EEEEEE] bg-white text-[#171717]">
          <div className="mz-container grid h-9 grid-cols-[2rem_1fr_2rem] items-center text-xs">
            <span />
            <Link
              to={getSafeLink(settings.announcementLink)}
              className="truncate text-center tracking-wide underline-offset-4 hover:underline"
            >
              {settings.announcementText}
            </Link>
            <button
              type="button"
              onClick={dismissAnnouncement}
              aria-label="Dismiss announcement"
              className="flex h-8 w-8 items-center justify-center justify-self-end text-[#777777] hover:text-[#171717]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <header
        className={cn(
          'sticky top-0 z-40 border-b border-[#EEEEEE] bg-white transition-shadow',
          scrolled && 'shadow-[0_8px_24px_-16px_rgba(23,23,23,0.25)]'
        )}
        onMouseLeave={scheduleCloseMega}
      >
        <div
          className={cn(
            'mz-container grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 transition-[height] duration-200 lg:gap-6',
            scrolled ? 'lg:h-16' : 'lg:h-20'
          )}
        >
          <div className="justify-self-start lg:hidden">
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

          <BrandLogo
            size="lg"
            iconOnly
            className="h-11 w-auto justify-self-center lg:h-12 lg:justify-self-start"
          />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 self-stretch lg:flex xl:gap-10"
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
                  className="flex h-full items-center"
                >
                  <Link
                    to={getSafeLink(item.path)}
                    aria-haspopup={item.hasMegaMenu ? 'true' : undefined}
                    aria-expanded={item.hasMegaMenu ? open : undefined}
                    onFocus={() => (item.hasMegaMenu ? openMega(item.id) : setActiveMenuId(null))}
                    className={cn(
                      'relative flex items-center gap-1 py-2 whitespace-nowrap text-sm font-medium transition-colors',
                      'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-[#171717] after:transition-transform',
                      isActive || open
                        ? 'text-[#171717] after:scale-x-100'
                        : 'text-[#555550] after:scale-x-0 hover:text-[#171717] hover:after:scale-x-100'
                    )}
                  >
                    {item.label}
                    {item.hasMegaMenu && (
                      <ChevronDown
                        className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')}
                      />
                    )}
                  </Link>
                </div>
              );
            })}
          </nav>

          <div className="flex items-center justify-self-end gap-0.5 sm:gap-1">
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="mr-2 hidden h-8 items-center rounded-full border border-[#EEEEEE] px-3 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white lg:inline-flex"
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
                <span className="absolute bottom-2 right-2 h-1.5 w-1.5 rounded-full bg-[#171717]" />
              )}
            </Link>
            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlist.length})`}
              className={cn(iconBtn, 'hidden sm:flex')}
            >
              <Heart className={iconSize} strokeWidth={1.75} />
              {wishlist.length > 0 && (
                <span className={cn(badge, 'bg-[#171717]')}>{wishlist.length}</span>
              )}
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

        {activeNavItem && (
          <div
            onMouseEnter={() => openMega(activeNavItem.id)}
            onMouseLeave={scheduleCloseMega}
            className={cn(overlay, 'hidden lg:block')}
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
                            <span className="block text-xs text-[#6B6B6B]">{col.subtitle}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link to="/collections" className="inline-block text-xs font-medium underline underline-offset-4">
                      View all collections
                    </Link>
                  </div>
                  <div className="col-span-8 grid grid-cols-2 gap-4">
                    {collectionCards('aspect-[16/10]')}
                  </div>
                </>
              ) : (
                <>
                  <div className="col-span-3 space-y-4">
                    <p className={menuHeading}>Shop {activeNavItem.label}</p>
                    <ul className="space-y-2.5">
                      <li>
                        <Link to={activeNavItem.path} className={cn(menuLink, 'font-medium')}>
                          All {activeNavItem.label}
                        </Link>
                      </li>
                      {categoriesFor(activeNavItem.department).map((cat) => (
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
                    {collectionCards('aspect-[4/3]')}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {searchOpen && (
          <div className={cn(overlay, 'max-h-[80vh] overflow-y-auto')}>
            <div className="mz-container py-5 sm:py-6">
              <form onSubmit={handleSearchSubmit} role="search" className="flex items-center gap-3">
                <Search className="h-4 w-4 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, categories, or colors"
                  aria-label="Search products"
                  className="w-full border-b border-[#EEEEEE] bg-transparent py-2 text-base text-[#171717] placeholder:text-[#777777] focus:border-[#171717] focus:outline-none sm:text-sm"
                />
                {searchQuery && catalogStatus.products === 'loading' && (
                  <ZLoader size="xs" variant="inline" label="Searching" />
                )}
                {searchQuery && (
                  <button
                    type="submit"
                    className="h-9 shrink-0 rounded-full bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#444444]"
                  >
                    Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className={iconBtn}
                >
                  <X className="h-4 w-4" />
                </button>
              </form>

              {!searchQuery.trim() ? (
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="mr-1">Browse</span>
                  {navCategories.slice(0, 6).map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      className={cn(chip, 'border border-[#EEEEEE] bg-[#F7F7F7] hover:border-[#171717]')}
                    >
                      {cat.name}
                    </Link>
                  ))}
                  <Link to="/shop" className={cn(chip, 'bg-[#171717] text-white hover:bg-[#171717]')}>
                    All products
                  </Link>
                </div>
              ) : catalogStatus.products === 'loading' && products.length === 0 ? (
                <div className="mt-5">
                  <PageLoader variant="inline" delayMs={0} label="Searching ZAVRENO catalog…" />
                </div>
              ) : searchResults.length === 0 ? (
                <p className="mt-5 text-sm">
                  Nothing matched &ldquo;{searchQuery}&rdquo;. Try a different word or{' '}
                  <Link to="/shop" className="underline underline-offset-4">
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
                      <p className="mt-2 truncate text-xs font-medium text-[#171717]">{product.title}</p>
                      <p className="text-xs tabular-nums">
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

      {mobileOpen && (
        <div
          className="mz-animate-fade-in fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="flex h-full w-[86%] max-w-[360px] flex-col rounded-r-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[#EEEEEE] px-4">
              <BrandLogo size="lg" iconOnly className="h-10 w-auto" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className={cn(iconBtn, '-mr-2')}
              >
                <X className={iconSize} />
              </button>
            </div>

            <div className="mz-scroll flex-1 overflow-y-auto px-4 py-3">
              <ul className="divide-y divide-[#EEEEEE]">
                {visibleNav.map((item) => {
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
                        {item.hasMegaMenu && (
                          <button
                            type="button"
                            onClick={() => setExpandedMobileId(expanded ? null : item.id)}
                            aria-label={`Toggle ${item.label} menu`}
                            aria-expanded={expanded}
                            className="flex h-11 w-11 items-center justify-center"
                          >
                            <ChevronDown
                              className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')}
                            />
                          </button>
                        )}
                      </div>
                      {item.hasMegaMenu && expanded && (
                        <ul className="space-y-0.5 pb-3 pl-3">
                          {item.type === 'collection' ? (
                            visibleCollections.map((col) => (
                              <li key={col.id}>
                                <Link to={`/collections/${col.slug}`} className={mobileSubLink}>
                                  {col.title}
                                </Link>
                              </li>
                            ))
                          ) : (
                            <>
                              <li>
                                <Link to={item.path} className="block py-2 text-sm font-medium">
                                  All {item.label}
                                </Link>
                              </li>
                              {categoriesFor(item.department).map((cat) => (
                                <li key={cat.id}>
                                  <Link
                                    to={`/category/${cat.slug}?dept=${item.department ?? 'all'}`}
                                    className={mobileSubLink}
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

              <div className="mt-5 space-y-1 border-t border-[#EEEEEE] pt-4 text-sm">
                <Link to={user ? '/account' : '/login'} className={drawerLink}>
                  {user ? `Account (${user.name})` : 'Sign in or register'}
                </Link>
                <Link to="/wishlist" className={drawerLink}>
                  Wishlist ({wishlist.length})
                </Link>
                <Link to="/size-guide" className={drawerLink}>
                  Size guide
                </Link>
                {user?.role === 'admin' && (
                  <Link to="/admin" className={cn(drawerLink, 'font-medium')}>
                    Admin dashboard
                  </Link>
                )}
              </div>
            </div>

            <div className="border-t border-[#EEEEEE] bg-white px-4 py-3 text-[11px]">
              {settings.brandName || 'ZAVRENO'} Contemporary Apparel
            </div>
          </div>
        </div>
      )}
    </>
  );
}