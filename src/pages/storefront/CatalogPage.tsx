import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { BannerBlock } from '../../components/storefront/BannerBlock';
import { ProductCard } from '../../components/storefront/ProductCard';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { ALL_SIZES, type Department, type SizeCode } from '../../types';
import { cn, formatPrice } from '../../utils/format';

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

export function CatalogPage({ mode, fixedSlug }: CatalogPageProps) {
  const params = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const slug = fixedSlug ?? params.slug ?? '';

  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const collections = useCatalogStore((s) => s.collections);
  const banners = useCmsStore((s) => s.banners);
  const settings = useCmsStore((s) => s.settings);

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
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeCategory = useMemo(
    () =>
      mode === 'category'
        ? categories.find((c) => c.slug === slug && c.enabled && !c.archived)
        : undefined,
    [mode, slug, categories]
  );

  const activeCollection = useMemo(
    () =>
      mode === 'collection'
        ? collections.find((c) => c.slug === slug && c.visible)
        : undefined,
    [mode, slug, collections]
  );

  useEffect(() => {
    setSelectedCategory('all');
    setSelectedSizes([]);
    setSelectedColors([]);
    setPriceRange('all');
    setInStockOnly(false);
    setSelectedDept(
      mode === 'men' || mode === 'women'
        ? mode
        : ((searchParams.get('dept') as Department | 'all' | null) ?? 'all')
    );
    setSortBy((searchParams.get('sort') as SortOption | null) ?? 'featured');
  }, [mode, slug]);

  const filterableCategories = useMemo(
    () =>
      categories
        .filter((c) => c.enabled && !c.archived && c.slug !== 'men' && c.slug !== 'women')
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  const baseProducts = useMemo(() => {
    let list = products.filter((p) => p.status === 'active');

    if (mode === 'men') {
      list = list.filter((p) => p.department === 'men' || p.department === 'unisex');
    } else if (mode === 'women') {
      list = list.filter((p) => p.department === 'women' || p.department === 'unisex');
    } else if (mode === 'category') {
      if (!activeCategory) return [];
      if (activeCategory.slug === 'men' || activeCategory.slug === 'women') {
        list = list.filter(
          (p) => p.department === activeCategory.slug || p.department === 'unisex'
        );
      } else {
        const childIds = new Set(
          categories.filter((c) => c.parentId === activeCategory.id).map((c) => c.id)
        );
        list = list.filter((p) => p.categoryId === activeCategory.id || childIds.has(p.categoryId));
      }
    } else if (mode === 'collection') {
      if (!activeCollection) return [];
      const ids = new Set(activeCollection.productIds);
      list = list.filter((p) => ids.has(p.id));
    }

    if (urlQuery.trim()) {
      const q = urlQuery.trim().toLowerCase();
      list = list.filter((p) => {
        const cat = categories.find((c) => c.id === p.categoryId);
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          (cat?.name.toLowerCase().includes(q) ?? false) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q))
        );
      });
    }

    return list;
  }, [products, mode, activeCategory, activeCollection, categories, urlQuery]);

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of baseProducts) {
      for (const c of p.colors) {
        if (!map.has(c.name)) map.set(c.name, c.hex);
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [baseProducts]);

  const filteredProducts = useMemo(() => {
    const range = PRICE_RANGES.find((r) => r.id === priceRange) ?? PRICE_RANGES[0];

    const list = baseProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (
        mode !== 'men' &&
        mode !== 'women' &&
        selectedDept !== 'all' &&
        p.department !== selectedDept &&
        p.department !== 'unisex'
      ) {
        return false;
      }
      if (selectedSizes.length > 0) {
        const hasSize = selectedSizes.some((sz) => p.sizes.includes(sz));
        if (!hasSize) return false;
      }
      if (selectedColors.length > 0) {
        const hasColor = selectedColors.some((col) =>
          p.colors.some((c) => c.name === col)
        );
        if (!hasColor) return false;
      }
      const effectivePrice = p.salePrice ?? p.price;
      if (effectivePrice < range.min || effectivePrice > range.max) return false;
      if (inStockOnly) {
        const totalStock = p.variants.reduce((sum, v) => sum + v.stock, 0);
        if (totalStock <= 0) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'newest':
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case 'price_asc':
        sorted.sort((a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price));
        break;
      case 'price_desc':
        sorted.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price));
        break;
      default:
        sorted.sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return a.displayOrder - b.displayOrder;
        });
        break;
    }
    return sorted;
  }, [
    baseProducts,
    selectedCategory,
    selectedDept,
    selectedSizes,
    selectedColors,
    priceRange,
    inStockOnly,
    sortBy,
    mode,
  ]);

  const pageBanner = useMemo(() => {
    const visible = banners.filter((b) => b.visible).sort((a, b) => a.displayOrder - b.displayOrder);
    if (mode === 'men') return visible.find((b) => b.location === 'men_page');
    if (mode === 'women') return visible.find((b) => b.location === 'women_page');
    if (mode === 'all' && !urlQuery) return visible.find((b) => b.location === 'shop_page');
    if (mode === 'category' && activeCategory) {
      return visible.find(
        (b) => b.location === 'category_page' && b.categorySlug === activeCategory.slug
      );
    }
    return undefined;
  }, [banners, mode, activeCategory, urlQuery]);

  const pageTitle = urlQuery
    ? `Search: "${urlQuery}"`
    : mode === 'men'
    ? 'Men'
    : mode === 'women'
    ? 'Women'
    : mode === 'category'
    ? activeCategory?.name ?? 'Category not found'
    : mode === 'collection'
    ? activeCollection?.title ?? 'Collection not found'
    : 'All Products';

  const pageDescription = urlQuery
    ? `Showing matching garments across the MUZAVE catalog.`
    : mode === 'category'
    ? activeCategory?.description
    : mode === 'collection'
    ? activeCollection?.description
    : mode === 'men'
    ? 'Structured silhouettes, heavyweight jersey, and relaxed tailoring for men.'
    : mode === 'women'
    ? 'Fluid tailoring, crisp shirting, and architectural everyday layers for women.'
    : 'Explore the complete MUZAVE clothing line across categories, colors, and sizes.';

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (mode !== 'men' && mode !== 'women' && selectedDept !== 'all' ? 1 : 0) +
    selectedSizes.length +
    selectedColors.length +
    (priceRange !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (urlQuery ? 1 : 0);

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedDept(mode === 'men' || mode === 'women' ? mode : 'all');
    setSelectedSizes([]);
    setSelectedColors([]);
    setPriceRange('all');
    setInStockOnly(false);
    if (urlQuery) {
      searchParams.delete('q');
      setSearchParams(searchParams);
    }
  };

  const toggleSize = (size: SizeCode) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const filterPanel = (
    <div className="space-y-6">
      {/* Category */}
      {mode !== 'category' && (
        <div>
          <h3 className="text-xs font-medium text-[#171717]">Category</h3>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li>
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'w-full text-left py-1 transition-colors',
                  selectedCategory === 'all'
                    ? 'font-medium text-[#171717]'
                    : 'text-[#666663] hover:text-[#171717]'
                )}
              >
                All Categories
              </button>
            </li>
            {filterableCategories.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    'w-full text-left py-1 transition-colors',
                    selectedCategory === cat.id
                      ? 'font-medium text-[#171717]'
                      : 'text-[#666663] hover:text-[#171717]'
                  )}
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Department */}
      {mode !== 'men' && mode !== 'women' && (
        <div className="border-t border-[#E8E8E5] pt-5">
          <h3 className="text-xs font-medium text-[#171717]">Department</h3>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {(
              [
                ['all', 'All'],
                ['men', 'Men'],
                ['women', 'Women'],
                ['unisex', 'Unisex'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSelectedDept(val)}
                className={cn(
                  'h-9 border text-xs transition-colors',
                  selectedDept === val
                    ? 'border-[#171717] bg-[#171717] font-medium text-white'
                    : 'border-[#E8E8E5] text-[#444441] hover:border-[#171717]'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Size */}
      <div className="border-t border-[#E8E8E5] pt-5">
        <h3 className="text-xs font-medium text-[#171717]">Size</h3>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {ALL_SIZES.map((size) => {
            const active = selectedSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => toggleSize(size)}
                className={cn(
                  'h-9 border text-xs font-medium transition-colors',
                  active
                    ? 'border-[#171717] bg-[#171717] text-white'
                    : 'border-[#E8E8E5] text-[#171717] hover:border-[#171717]'
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      {/* Color */}
      {availableColors.length > 0 && (
        <div className="border-t border-[#E8E8E5] pt-5">
          <h3 className="text-xs font-medium text-[#171717]">Color</h3>
          <ul className="mt-3 space-y-2">
            {availableColors.map((col) => {
              const active = selectedColors.includes(col.name);
              return (
                <li key={col.name}>
                  <button
                    type="button"
                    onClick={() => toggleColor(col.name)}
                    className="flex w-full items-center gap-2.5 text-left text-sm"
                  >
                    <ColorSwatch
                      hex={col.hex}
                      name={col.name}
                      size="sm"
                      selected={active}
                      interactive={false}
                    />
                    <span
                      className={cn(
                        'transition-colors',
                        active
                          ? 'font-medium text-[#171717] underline underline-offset-4'
                          : 'text-[#666663] hover:text-[#171717]'
                      )}
                    >
                      {col.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Price */}
      <div className="border-t border-[#E8E8E5] pt-5">
        <h3 className="text-xs font-medium text-[#171717]">Price ({settings.currencyCode})</h3>
        <ul className="mt-3 space-y-1.5 text-sm">
          {PRICE_RANGES.map((range) => (
            <li key={range.id}>
              <button
                type="button"
                onClick={() => setPriceRange(range.id)}
                className={cn(
                  'w-full py-1 text-left transition-colors',
                  priceRange === range.id
                    ? 'font-medium text-[#171717]'
                    : 'text-[#666663] hover:text-[#171717]'
                )}
              >
                {range.id === 'all'
                  ? range.label
                  : range.id === 'under_5000'
                  ? `Under ${formatPrice(5000, settings)}`
                  : range.id === '5000_8000'
                  ? `${formatPrice(5000, settings)} – ${formatPrice(8000, settings)}`
                  : `${formatPrice(8000, settings)}+`}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Availability */}
      <div className="border-t border-[#E8E8E5] pt-5">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-[#171717]">
          <span>In stock only</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 accent-[#171717]"
          />
        </label>
      </div>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={clearFilters}
          className="w-full border border-[#E8E8E5] py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  const isMissingEntity =
    (mode === 'category' && !activeCategory) ||
    (mode === 'collection' && !activeCollection);

  return (
    <div className="bg-white">
      {pageBanner ? (
        <BannerBlock banner={pageBanner} variant="page_header" />
      ) : (
        <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
          <div className="mz-container">
            <nav aria-label="Breadcrumb" className="text-xs text-[#666663]">
              <Link to="/" className="hover:text-[#171717]">
                Home
              </Link>
              <span className="mx-2" aria-hidden="true">/</span>
              {mode === 'collection' && (
                <>
                  <Link to="/collections" className="hover:text-[#171717]">
                    Collections
                  </Link>
                  <span className="mx-2" aria-hidden="true">/</span>
                </>
              )}
              <span className="text-[#171717]">{pageTitle}</span>
            </nav>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-[-0.015em] text-[#171717] md:text-4xl">
              {pageTitle}
            </h1>
            {pageDescription && (
              <p className="mt-2 max-w-2xl text-sm text-[#444441]">{pageDescription}</p>
            )}
          </div>
        </section>
      )}

      <section className="mz-section">
        <div className="mz-container">
          {isMissingEntity ? (
            <div className="border border-[#E8E8E5] bg-[#F5F5F2]/50 py-16 text-center px-4">
              <h2 className="font-display text-xl font-medium text-[#171717]">
                This {mode === 'category' ? 'category' : 'collection'} is unavailable
              </h2>
              <p className="mt-2 text-sm text-[#666663]">
                It may have been hidden, renamed, or archived in the local Admin catalog.
              </p>
              <Link
                to="/shop"
                className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
              >
                Browse All Products
              </Link>
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E5] pb-4">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="inline-flex h-9 items-center gap-2 border border-[#E8E8E5] px-3.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717] lg:hidden"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </button>
                  <p className="text-xs text-[#666663] tabular-nums sm:text-sm">
                    {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'product' : 'products'}
                  </p>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="hidden text-xs font-medium text-[#343B2E] underline underline-offset-4 sm:inline"
                    >
                      Clear filters
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="catalog-sort" className="text-xs text-[#666663] whitespace-nowrap">
                    Sort by
                  </label>
                  <select
                    id="catalog-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="h-9 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                  >
                    <option value="featured">Featured</option>
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Desktop filter sidebar */}
                <aside className="hidden lg:col-span-3 lg:block xl:col-span-2">
                  <div className="sticky top-24">{filterPanel}</div>
                </aside>

                {/* Product grid */}
                <div className="lg:col-span-9 xl:col-span-10">
                  {filteredProducts.length === 0 ? (
                    <div className="border border-[#E8E8E5] bg-[#F5F5F2]/50 py-16 text-center px-4">
                      <h2 className="font-display text-lg font-medium text-[#171717]">
                        No garments match these filters
                      </h2>
                      <p className="mt-1.5 text-sm text-[#666663]">
                        Adjust your size, color, or price selections to see available pieces.
                      </p>
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-5 inline-flex h-10 items-center bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
                      {filteredProducts.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden mz-animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8E8E5] px-4 py-3.5">
              <h2 className="font-display text-base font-medium text-[#171717]">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center text-[#171717]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5 mz-scroll">{filterPanel}</div>
            <div className="border-t border-[#E8E8E5] p-4">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="h-11 w-full bg-[#171717] text-xs font-medium text-white hover:bg-[#343B2E]"
              >
                View {filteredProducts.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
