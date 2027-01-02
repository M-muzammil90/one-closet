import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { SectionError } from '../../components/common/RecoveryUI';
import { ProductGridSkeleton } from '../../components/common/Skeletons';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { BannerBlock } from '../../components/storefront/BannerBlock';
import { ProductCard } from '../../components/storefront/ProductCard';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore, mapBanner } from '../../store/useCmsStore';
import { ALL_SIZES, type Department, type SizeCode } from '../../types';
import { cn } from '../../utils/format';
import { publicBrandName } from '../../utils/brand';
import { withRetry } from '../../services/api';
import { getBanners, getCategories, getCollections, getProducts } from '../../services/catalog.service';
import { Seo, seoSiteUrl } from '../../components/common/Seo';

interface CatalogPageProps {
  mode: 'all' | 'men' | 'women' | 'category' | 'collection';
  fixedSlug?: string;
}

type SortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc';

const PRICE_RANGES = [
  { id: 'all', label: 'All prices', min: 0, max: Infinity },
  { id: 'under_5000', label: 'Under 5,000', min: 0, max: 5000 },
  { id: '5000_8000', label: '5,000 – 8,000', min: 5000, max: 8000 },
  { id: '8000_plus', label: '8,000 and above', min: 8000, max: Infinity },
] as const;

function adaptProduct(p: any) {
  return {
    id: String(p._id || p.id),
    title: p.title || '',
    slug: p.slug || '',
    description: p.description || '',
    details: p.details || [],
    care: p.care || [],
    fabric: p.fabric || '',
    fit: p.fit || '',
    garmentType: p.garmentType || 'tshirt',
    categoryId: String(p.category?._id || p.category || ''),
    department: p.department || 'unisex',
    price: Number(p.price || 0),
    salePrice: p.salePrice ?? p.compareAtPrice ?? undefined,
    images: (p.images || []).map((i: any) => ({ url: i.url || '', alt: i.alt || '', preset: i.preset || 'center', tone: i.tone })),
    colors: p.colors || [],
    sizes: p.sizes || [],
    variants: (p.variants || []).map((v: any) => ({ id: String(v._id || v.id || ''), color: v.color || '', size: v.size || '', sku: v.sku || '', stock: Number(v.stock || 0) })),
    skuPrefix: p.sku || p.skuPrefix || '',
    status: p.status || 'draft',
    featured: Boolean(p.featured),
    newArrival: Boolean(p.newArrival),
    displayOrder: Number(p.displayOrder || 0),
    seo: p.seo ? { title: p.seo.title || '', description: p.seo.description || '' } : undefined,
    createdAt: p.createdAt ? String(p.createdAt).slice(0, 10) : '',
  };
}

function adaptCategory(c: any) {
  return {
    id: String(c._id || c.id),
    name: c.name || '',
    slug: c.slug || '',
    description: c.description || '',
    image: c.image || '',
    parentId: c.parentCategory ? String(c.parentCategory) : null,
    department: c.department || 'unisex',
    enabled: c.active !== false,
    archived: false,
    showInNav: c.showInNavigation !== false,
    showOnHomepage: Boolean(c.showOnHomepage),
    displayOrder: Number(c.displayOrder || 0),
  };
}

export function CatalogPage({ mode, fixedSlug }: CatalogPageProps) {
  const params = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const slug = fixedSlug ?? params.slug ?? '';
  const settings = useCmsStore((s) => s.settings);

  const storeProducts = useCatalogStore((s) => s.products);
  const storeCategories = useCatalogStore((s) => s.categories);
  const storeCollections = useCatalogStore((s) => s.collections);
  const storeBanners = useCmsStore((s) => s.banners);

  const [fetchedProducts, setFetchedProducts] = useState<any[] | null>(null);
  const [fetchedCategories, setFetchedCategories] = useState<any[] | null>(null);
  const [fetchedCollections, setFetchedCollections] = useState<any[] | null>(null);
  const [fetchedBanners, setFetchedBanners] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const products = fetchedProducts ?? storeProducts;
  const categories = fetchedCategories ?? storeCategories;
  const collections = fetchedCollections ?? storeCollections;
  const banners = fetchedBanners ?? storeBanners;

  const initialDept = (searchParams.get('dept') as Department | 'all' | null) ?? 'all';
  const initialSort = (searchParams.get('sort') as SortOption | null) ?? 'featured';
  const urlQuery = searchParams.get('q') ?? '';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDept, setSelectedDept] = useState<Department | 'all'>(
    mode === 'men' || mode === 'women' ? mode : initialDept
  );
  const [selectedSizes, setSelectedSizes] = useState<SizeCode[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<string>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    const qs: Record<string, string> = { limit: '100' };
    if (urlQuery) qs.search = urlQuery;

    Promise.allSettled([
      withRetry(() => getProducts(qs, { signal: controller.signal }), { retries: 2, signal: controller.signal }),
      withRetry(() => getCategories({ signal: controller.signal }), { retries: 2, signal: controller.signal }),
      withRetry(() => getCollections({ signal: controller.signal }), { retries: 2, signal: controller.signal }),
      withRetry(() => getBanners({ signal: controller.signal }), { retries: 2, signal: controller.signal }),
    ])
      .then(([pRes, cRes, colRes, bRes]) => {
        if (!active || controller.signal.aborted) return;
        if (pRes.status === 'fulfilled') setFetchedProducts(pRes.value.items.map(adaptProduct));
        if (cRes.status === 'fulfilled') setFetchedCategories(cRes.value.map(adaptCategory));
        if (colRes.status === 'fulfilled') setFetchedCollections(Array.isArray(colRes.value) ? colRes.value : []);
        if (bRes.status === 'fulfilled') setFetchedBanners(Array.isArray(bRes.value) ? bRes.value.map(mapBanner) : []);

        if (pRes.status === 'rejected') {
          setError('Products are temporarily unavailable.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [urlQuery, reloadTick]);

  useEffect(() => {
    setSelectedCategory('all');
    setSelectedSizes([]);
    setSelectedColors([]);
    setPriceRange('all');
    setInStockOnly(false);
    setSelectedDept(mode === 'men' || mode === 'women' ? mode : ((searchParams.get('dept') as Department | 'all' | null) ?? 'all'));
    setSortBy((searchParams.get('sort') as SortOption | null) ?? 'featured');
  }, [mode, slug]);

  const activeCategory = useMemo(
    () => mode === 'category' ? categories.find((c) => c.slug === slug && c.enabled && !c.archived) : undefined,
    [mode, slug, categories]
  );
  const activeCollection = useMemo(
    () => mode === 'collection' ? collections.find((c: any) => c.slug === slug && (c.visible !== false)) : undefined,
    [mode, slug, collections]
  );

  const filterableCategories = useMemo(
    () => categories.filter((c) => c.enabled && !c.archived && c.slug !== 'men' && c.slug !== 'women').sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  const baseProducts = useMemo(() => {
    let list = products.filter((p) => p.status === 'active');
    if (mode === 'men') list = list.filter((p) => p.department === 'men' || p.department === 'unisex');
    else if (mode === 'women') list = list.filter((p) => p.department === 'women' || p.department === 'unisex');
    else if (mode === 'category') {
      if (!activeCategory) return [];
      if (activeCategory.slug === 'men' || activeCategory.slug === 'women') list = list.filter((p) => p.department === activeCategory.slug || p.department === 'unisex');
      else {
        const childIds = new Set(categories.filter((c) => c.parentId === activeCategory.id).map((c) => c.id));
        list = list.filter((p) => p.categoryId === activeCategory.id || childIds.has(p.categoryId));
      }
    } else if (mode === 'collection') {
      if (!activeCollection) return [];
      const ids = new Set((activeCollection.productIds || []).map(String));
      list = list.filter((p) => ids.has(p.id));
    }
    return list;
  }, [products, mode, activeCategory, activeCollection, categories]);

  const availableColors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string }>();
    for (const p of baseProducts) {
      for (const c of p.colors) {
        const raw = String(c.name || '').trim();
        if (!raw) continue;
        const key = raw.toLowerCase();
        if (!map.has(key)) {
          const label = raw.charAt(0).toUpperCase() + raw.slice(1);
          map.set(key, { name: label, hex: c.hex });
        }
      }
    }
    return Array.from(map.values());
  }, [baseProducts]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of baseProducts) {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [baseProducts]);

  const filteredProducts = useMemo(() => {
    const range = PRICE_RANGES.find((r) => r.id === priceRange) ?? PRICE_RANGES[0];
    const q = localSearch.trim().toLowerCase();
    const list = baseProducts.filter((p) => {
      if (q) {
        const matchesQuery =
          p.title.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.colors.some((c: any) => String(c.name || '').toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (mode !== 'men' && mode !== 'women' && selectedDept !== 'all' && p.department !== selectedDept && p.department !== 'unisex') return false;
      if (selectedSizes.length > 0 && !selectedSizes.some((sz) => p.sizes.includes(sz))) return false;
      if (
        selectedColors.length > 0 &&
        !selectedColors.some((col) =>
          p.colors.some((c: any) => String(c.name || '').trim().toLowerCase() === col.toLowerCase())
        )
      ) {
        return false;
      }
      const effectivePrice = p.salePrice ?? p.price;
      if (effectivePrice < range.min || effectivePrice > range.max) return false;
      if (inStockOnly && p.variants.reduce((s: number, v: any) => s + v.stock, 0) <= 0) return false;
      return true;
    });
    const sorted = [...list];
    switch (sortBy) {
      case 'newest': sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); break;
      case 'price_asc': sorted.sort((a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price)); break;
      case 'price_desc': sorted.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price)); break;
      default: sorted.sort((a, b) => a.featured !== b.featured ? (a.featured ? -1 : 1) : a.displayOrder - b.displayOrder);
    }
    return sorted;
  }, [baseProducts, localSearch, selectedCategory, selectedDept, selectedSizes, selectedColors, priceRange, inStockOnly, sortBy, mode]);

  const pageBanner = useMemo(() => {
    const visible = banners.filter((b) => b.visible !== false).sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    if (mode === 'men') return visible.find((b) => b.location === 'men_page');
    if (mode === 'women') return visible.find((b) => b.location === 'women_page');
    if (mode === 'all' && !urlQuery) return visible.find((b) => b.location === 'shop_page');
    if (mode === 'category' && activeCategory) return visible.find((b) => b.location === 'category_page' && b.categorySlug === activeCategory.slug);
    return undefined;
  }, [banners, mode, activeCategory, urlQuery]);

  const pageTitle = urlQuery ? `Search: "${urlQuery}"` : mode === 'men' ? 'Men' : mode === 'women' ? 'Women' : mode === 'category' ? activeCategory?.name ?? 'Category not found' : mode === 'collection' ? activeCollection?.title ?? 'Collection not found' : 'All Products';
  const publicBrand = publicBrandName(settings.brandName);
  const pageDescription = urlQuery ? `Showing matching garments across the ${publicBrand} catalog.` : mode === 'category' ? activeCategory?.description : mode === 'collection' ? activeCollection?.description : mode === 'men' ? 'Structured silhouettes, heavyweight jersey, and relaxed tailoring for men.' : mode === 'women' ? 'Fluid tailoring, crisp shirting, and architectural everyday layers for women.' : `Explore the complete ${publicBrand} clothing line across categories, colors, and sizes.`;

  const activeFilterCount = (selectedCategory !== 'all' ? 1 : 0) + (mode !== 'men' && mode !== 'women' && selectedDept !== 'all' ? 1 : 0) + selectedSizes.length + selectedColors.length + (priceRange !== 'all' ? 1 : 0) + (inStockOnly ? 1 : 0) + (localSearch.trim() ? 1 : 0);
  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedDept(mode === 'men' || mode === 'women' ? mode : 'all');
    setSelectedSizes([]);
    setSelectedColors([]);
    setPriceRange('all');
    setInStockOnly(false);
    setLocalSearch('');
    if (urlQuery) { searchParams.delete('q'); setSearchParams(searchParams); }
  };
  const toggleSize = (size: SizeCode) => setSelectedSizes((prev) => prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]);
  const toggleColor = (color: string) => setSelectedColors((prev) => prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]);

  const chip = (active: boolean) =>
    cn(
      'h-8 rounded-lg border text-xs transition-colors',
      active
        ? 'border-[#171717] bg-[#171717] text-white'
        : 'border-neutral-200 bg-white text-[#171717] hover:border-[#171717]'
    );

  const group = (title: string, children: ReactNode) => (
    <details open className="group border-t border-neutral-200 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold text-[#171717] [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-base font-normal text-neutral-500 group-open:hidden">+</span>
        <span aria-hidden="true" className="hidden text-base font-normal text-neutral-500 group-open:inline">−</span>
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );

  const option = (key: string, label: string, active: boolean, onClick: () => void, count?: number) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
        active ? 'bg-[#171717] text-white' : 'text-neutral-700 hover:bg-neutral-100'
      )}
    >
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="tabular-nums opacity-60">{count}</span>}
    </button>
  );

  const filterPanel = (
    <div>
      <div className="flex items-center justify-between pb-3">
        <h3 className="text-sm font-semibold text-[#171717]">
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </h3>
        {activeFilterCount > 0 && (
          <button type="button" onClick={clearFilters} className="text-xs text-neutral-500 underline underline-offset-4 hover:text-[#171717]">
            Clear all
          </button>
        )}
      </div>

      {mode !== 'category' &&
        group('Category', (
          <div className="space-y-0.5">
            {option('all', 'All categories', selectedCategory === 'all', () => setSelectedCategory('all'), baseProducts.length)}
            {filterableCategories.map((cat) =>
              option(cat.id, cat.name, selectedCategory === cat.id, () => setSelectedCategory(cat.id), categoryCounts.get(cat.id) ?? 0)
            )}
          </div>
        ))}

      {mode !== 'men' && mode !== 'women' &&
        group('Department', (
          <div className="grid grid-cols-2 gap-1.5">
            {([['all', 'All'], ['men', 'Men'], ['women', 'Women'], ['unisex', 'Unisex']] as const).map(([val, label]) => (
              <button key={val} type="button" onClick={() => setSelectedDept(val)} className={chip(selectedDept === val)}>
                {label}
              </button>
            ))}
          </div>
        ))}

      {group('Size', (
        <div className="grid grid-cols-4 gap-1.5">
          {ALL_SIZES.map((size) => (
            <button key={size} type="button" onClick={() => toggleSize(size)} className={chip(selectedSizes.includes(size))}>
              {size}
            </button>
          ))}
        </div>
      ))}

      {availableColors.length > 0 &&
        group('Color', (
          <div className="flex flex-wrap gap-1.5">
            {availableColors.map((col) => {
              const active = selectedColors.some((c) => c.toLowerCase() === col.name.toLowerCase());
              return (
                <button key={col.name} type="button" onClick={() => toggleColor(col.name)} aria-pressed={active} className={cn(chip(active), 'flex items-center gap-1.5 px-2')}>
                  <ColorSwatch hex={col.hex} name={col.name} size="sm" selected={false} interactive={false} />
                  {col.name}
                </button>
              );
            })}
          </div>
        ))}

      {group(`Price (${settings.currencyCode})`, (
        <div className="space-y-0.5">
          {PRICE_RANGES.map((range) =>
            option(range.id, range.label, priceRange === range.id, () => setPriceRange(range.id))
          )}
        </div>
      ))}

      <label className="flex cursor-pointer items-center justify-between border-t border-neutral-200 pt-3 text-[13px] font-semibold text-[#171717]">
        In stock only
        <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} className="h-4 w-4 accent-[#171717]" />
      </label>
    </div>
  );

  const isMissingEntity = (mode === 'category' && !loading && !activeCategory) || (mode === 'collection' && !loading && !activeCollection);

  const seoTitle = pageTitle;
  const seoDesc = pageDescription || `Shop ${publicBrand} contemporary clothing.`;
  const seoPath =
    mode === 'all' ? '/shop' :
    mode === 'men' ? '/men' :
    mode === 'women' ? '/women' :
    mode === 'category' && activeCategory ? `/category/${activeCategory.slug}` :
    mode === 'collection' && activeCollection ? `/collections/${activeCollection.slug}` :
    '/shop';
  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
    ...(mode === 'collection'
      ? [{ '@type': 'ListItem', position: 2, name: 'Collections', item: seoSiteUrl ? `${seoSiteUrl}/collections` : '/collections' }]
      : []),
    {
      '@type': 'ListItem',
      position: mode === 'collection' ? 3 : 2,
      name: pageTitle,
      item: seoSiteUrl ? `${seoSiteUrl}${seoPath}` : seoPath,
    },
  ];
  const catalogJsonLd = isMissingEntity || urlQuery
    ? undefined
    : {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'BreadcrumbList', itemListElement: breadcrumbItems },
          {
            '@type': 'CollectionPage',
            name: pageTitle,
            description: seoDesc,
            url: seoSiteUrl ? `${seoSiteUrl}${seoPath}` : seoPath,
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: filteredProducts.length,
              itemListElement: filteredProducts.slice(0, 12).map((p, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                url: seoSiteUrl ? `${seoSiteUrl}/product/${p.slug}` : `/product/${p.slug}`,
                name: p.title,
              })),
            },
          },
        ],
      };

  return (
    <div className="bg-white">
      <Seo
        title={seoTitle}
        description={seoDesc.slice(0, 160)}
        canonicalPath={seoPath}
        noindex={Boolean(urlQuery) || isMissingEntity}
        jsonLd={catalogJsonLd}
      />
      {pageBanner ? <BannerBlock banner={pageBanner} variant="page_header" /> : (
        <section className="border-b border-neutral-200 bg-neutral-50 py-6 md:py-8">
          <div className="mz-container">
            <nav aria-label="Breadcrumb" className="text-xs text-neutral-500">
              <Link to="/" className="hover:text-[#171717]">Home</Link>
              <span className="mx-2" aria-hidden="true">/</span>
              {mode === 'collection' && <><Link to="/collections" className="hover:text-[#171717]">Collections</Link><span className="mx-2" aria-hidden="true">/</span></>}
              <span className="text-[#171717]">{pageTitle}</span>
            </nav>
            <h1 className="mt-2 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-3xl">{pageTitle}</h1>
            {pageDescription && <p className="mt-1.5 max-w-2xl text-sm text-neutral-600">{pageDescription}</p>}
          </div>
        </section>
      )}
      <section className="mz-section">
        <div className="mz-container">
          {error && products.length === 0 ? (
            <SectionError
              message={error}
              onRetry={() => setReloadTick((t) => t + 1)}
              retrying={loading}
            />
          ) : loading && products.length === 0 ? (
            <div className="space-y-6">
              <PageLoader variant="inline" delayMs={0} label="Loading Catalog…" />
              <ProductGridSkeleton count={8} />
            </div>
          ) : isMissingEntity ? (
            <div className="rounded-2xl bg-neutral-100 px-4 py-16 text-center">
              <h2 className="font-display text-xl font-medium text-[#171717]">This {mode === 'category' ? 'category' : 'collection'} is unavailable</h2>
              <p className="mt-2 text-sm text-neutral-600">It may have been hidden, renamed, or archived in Admin.</p>
              <Link to="/shop" className="mt-6 inline-flex h-10 items-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white">Browse All Products</Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex flex-col gap-3 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => setMobileFiltersOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 text-xs font-medium text-[#171717] hover:border-[#171717] lg:hidden">
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </button>
                  <p className="text-xs tabular-nums text-neutral-500 sm:text-sm">
                    Showing <span className="font-medium text-[#171717]">{filteredProducts.length}</span> {filteredProducts.length === 1 ? 'product' : 'products'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 sm:w-52 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="search"
                      value={localSearch}
                      onChange={(e) => setLocalSearch(e.target.value)}
                      placeholder="Filter pieces..."
                      className="h-9 w-full rounded-full border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs text-[#171717] focus:border-[#171717] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="catalog-sort" className="whitespace-nowrap text-xs text-neutral-500">Sort by</label>
                    <select id="catalog-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)} className="h-9 rounded-full border border-neutral-200 bg-white px-3.5 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none">
                      <option value="featured">Featured</option>
                      <option value="newest">Newest</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
                {/* sticky aside par hi hona chahiye */}
                <aside className="hidden self-start lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-3 [scrollbar-width:thin]">
                  {filterPanel}
                </aside>
                <div className="min-w-0">
                  {filteredProducts.length === 0 ? (
                    <div className="rounded-2xl bg-neutral-100 px-4 py-16 text-center">
                      <h2 className="font-display text-lg font-medium text-[#171717]">No garments match your filters</h2>
                      <p className="mt-1.5 text-sm text-neutral-600">Try adjusting your search or clearing active filters.</p>
                      {activeFilterCount > 0 && (
                        <button type="button" onClick={clearFilters} className="mt-5 inline-flex h-9 items-center rounded-full bg-[#171717] px-5 text-xs font-medium text-white">
                          Reset Filters
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 sm:gap-x-4 sm:gap-y-6 md:grid-cols-3 xl:grid-cols-4">
                      {filteredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
      {mobileFiltersOpen && (
        <div className="mz-animate-fade-in fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] lg:hidden" role="dialog" aria-modal="true" aria-label="Filter products" onClick={() => setMobileFiltersOpen(false)}>
          <div className="flex h-full w-full max-w-xs flex-col bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3.5">
              <h2 className="font-display text-base font-medium text-[#171717]">Filters</h2>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters" className="flex h-9 w-9 items-center justify-center rounded-full text-[#171717] hover:bg-neutral-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="mz-scroll flex-1 overflow-y-auto px-4 py-5">{filterPanel}</div>
            <div className="border-t border-neutral-200 p-4">
              <button type="button" onClick={() => setMobileFiltersOpen(false)} className="h-11 w-full rounded-full bg-[#171717] text-xs font-medium text-white">
                View {filteredProducts.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}