import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Droplets,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wind,
} from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { Modal } from '../../components/common/Modal';
import { SectionError } from '../../components/common/RecoveryUI';
import { HeroSkeleton, ProductGridSkeleton } from '../../components/common/Skeletons';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { HeroSlider } from '../../components/storefront/HeroSlider';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Fabric, FabricCategory, Product } from '../../types';
import { cn, formatPrice, getSafeLink } from '../../utils/format';
import { Seo, seoSiteUrl } from '../../components/common/Seo';

const CATEGORY_TABS: Array<'All' | FabricCategory> = [
  'All',
  'Jersey',
  'Poplin',
  'Fleece',
  'Twill',
  'Gabardine',
  'Blends',
];

type FabricSort = 'featured' | 'price_asc' | 'price_desc' | 'name_asc';
type DiscountFilter = 'all' | 'on_sale';

function matchProductsForFabric(fabric: Fabric, products: Product[]): Product[] {
  const catKeyword = fabric.category.toLowerCase();
  const nameWords = fabric.name
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const gsmMatch = fabric.weightGsm.toLowerCase().replace(/\s+/g, '');

  return products.filter((p) => {
    if (p.status !== 'active') return false;
    const pFabric = p.fabric.toLowerCase();
    const pFabricCompact = pFabric.replace(/\s+/g, '');
    if (pFabric.includes(catKeyword)) return true;
    if (gsmMatch && pFabricCompact.includes(gsmMatch)) return true;
    return nameWords.some((w) => pFabric.includes(w));
  });
}

function getEffectivePrice(fabric: Fabric): number {
  if (fabric.salePrice && fabric.salePrice > 0 && fabric.salePrice < fabric.price) {
    return fabric.salePrice;
  }
  return fabric.price;
}

function getDiscountMetrics(fabric: Fabric) {
  const hasSale =
    typeof fabric.salePrice === 'number' &&
    fabric.salePrice > 0 &&
    fabric.salePrice < fabric.price;
  if (!hasSale || !fabric.salePrice) {
    return { hasSale: false, savings: 0, percentOff: 0 };
  }
  const savings = fabric.price - fabric.salePrice;
  const percentOff = Math.round((savings / fabric.price) * 100);
  return { hasSale: true, savings, percentOff };
}

export function FabricsPage() {
  const { hash } = useLocation();
  const banners = useCmsStore((s) => s.banners);
  const fabrics = useCmsStore((s) => s.fabrics);
  const fabricsBranding = useCmsStore((s) => s.fabricsBranding);
  const cmsStatus = useCmsStore((s) => s.resourceStatus);
  const hasCachedCms = useCmsStore((s) => s.hasCached);
  const fetchFabrics = useCmsStore((s) => s.fetchFabrics);
  const settings = useCmsStore((s) => s.settings);
  const products = useCatalogStore((s) => s.products);
  const addToCart = useShopStore((s) => s.addToCart);
  const pushToast = useShopStore((s) => s.pushToast);

  useEffect(() => {
    if (hash === '#fabric-catalog') {
      document.getElementById('fabric-catalog')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  const [activeCategory, setActiveCategory] = useState<'All' | FabricCategory>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<FabricSort>('featured');
  const [discountFilter, setDiscountFilter] = useState<DiscountFilter>('all');
  const [selectedFabric, setSelectedFabric] = useState<Fabric | null>(null);

  const sliderBanners = useMemo(
    () =>
      banners
        .filter((b) => b.location === 'fabrics_page' && b.visible)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [banners]
  );

  const visibleFabrics = useMemo(
    () =>
      fabrics
        .filter((f) => f.visible)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [fabrics]
  );

  const homeApprovedFabrics = useMemo(
    () => visibleFabrics.filter((f) => f.approvedForHome),
    [visibleFabrics]
  );

  const filteredFabrics = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = visibleFabrics.filter((f) => {
      if (activeCategory !== 'All' && f.category !== activeCategory) return false;
      if (discountFilter === 'on_sale' && !getDiscountMetrics(f).hasSale) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.composition.toLowerCase().includes(q) ||
        f.weightGsm.toLowerCase().includes(q) ||
        f.feel.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    } else if (sortBy === 'name_asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [visibleFabrics, activeCategory, query, sortBy, discountFilter]);

  const selectedMatches = useMemo(
    () => (selectedFabric ? matchProductsForFabric(selectedFabric, products) : []),
    [selectedFabric, products]
  );

  const handleAddFabricCutToBag = async (fabric: Fabric) => {
    const unitPrice = getEffectivePrice(fabric);
    const ok = await addToCart({
      productId: fabric.id,
      title: `${fabric.name} (Unstitched 3m Cut)`,
      slug: `fabrics`,
      image: fabric.image,
      imagePreset: fabric.imagePreset ?? 'center',
      color: fabric.category,
      colorHex: fabric.swatchHex,
      size: 'M',
      sku: `FAB-${fabric.slug.slice(0, 6).toUpperCase()}`,
      price: unitPrice,
      quantity: 1,
      maxStock: 25,
    });
    if (ok) {
      pushToast(`Added "${fabric.name}" to your bag.`, 'olive');
      setSelectedFabric(null);
    }
  };

  return (
    <div className="bg-white">
      <Seo
        title="Fabrics"
        description="Explore signature textile construction, fabric weights, and material craft."
        canonicalPath="/fabrics"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
            { '@type': 'ListItem', position: 2, name: 'Fabrics', item: seoSiteUrl ? `${seoSiteUrl}/fabrics` : '/fabrics' },
          ],
        }}
      />
      {/* 1. Fabrics Page Hero Slider (Admin-controlled) */}
      {sliderBanners.length > 0 ? (
        <HeroSlider slides={sliderBanners} />
      ) : (cmsStatus.banners === 'idle' || cmsStatus.banners === 'loading') && !hasCachedCms.banners ? (
        <HeroSkeleton />
      ) : null}

      {/* 2. Filterable 4-Column Fabric Archive (Reference Editorial Grid) */}
      <section id="fabric-catalog" className="scroll-mt-20 py-8 md:py-10">
        <div className="mz-container">
          {/* Top Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-[#777777]">
            <Link to="/" className="hover:text-[#171717]">
              Home
            </Link>
            <span>/</span>
            <span>Fabrics</span>
            <span>/</span>
            <span className="text-[#171717]">Textile Archive</span>
          </nav>

          {sliderBanners.length === 0 && (
            <h1 className="mb-5 font-display text-3xl font-medium tracking-[-0.02em] text-[#171717] md:text-4xl">
              Fabrics &amp; Textile Archive
            </h1>
          )}

          {/* Category Filter Chips (Clean Sharp Bordered Buttons matching Reference) */}
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_TABS.map((cat) => {
              const active = activeCategory === cat;
              const count =
                cat === 'All'
                  ? visibleFabrics.length
                  : visibleFabrics.filter((f) => f.category === cat).length;
              if (cat !== 'All' && count === 0) return null;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    'inline-flex h-8 items-center rounded-[3px] border px-3.5 text-[11px] font-medium uppercase tracking-[0.06em] transition-colors',
                    active
                      ? 'border-[#171717] bg-[#171717] text-white'
                      : 'border-[#E8E3DC] bg-white text-[#171717] hover:border-[#171717]'
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Search + Count + Sort Row */}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-[#E8E3DC] pb-4 sm:gap-4">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#777777]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="SEARCH"
                aria-label="Search fabrics"
                className="h-9 w-full rounded-[3px] border border-[#171717] bg-white pl-8 pr-3 text-[11px] uppercase tracking-[0.06em] text-[#171717] placeholder:text-[#777777] focus:outline-none"
              />
            </div>

            <span className="text-[11px] uppercase tracking-[0.08em] text-[#77736D] tabular-nums">
              {filteredFabrics.length} {filteredFabrics.length === 1 ? 'PIECE' : 'PIECES'}
            </span>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as FabricSort)}
              aria-label="Sort fabrics"
              className="ml-auto h-9 rounded-[3px] border border-[#E8E3DC] bg-white px-3 text-xs text-[#171717] focus:border-[#171717] focus:outline-none sm:ml-0"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>

          {/* Secondary Discount Row */}
          <div className="mt-4 mb-6 flex items-center gap-3">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777777]">
              Discount
            </span>
            <select
              value={discountFilter}
              onChange={(e) => setDiscountFilter(e.target.value as DiscountFilter)}
              aria-label="Filter by discount"
              className="h-8 rounded-[3px] border border-[#E8E3DC] bg-white px-3 text-xs text-[#171717] focus:border-[#171717] focus:outline-none"
            >
              <option value="all">All fabrics</option>
              <option value="on_sale">On sale only</option>
            </select>
          </div>

          {/* 4-Column Portrait Fabric Cards */}
          {(cmsStatus.fabrics === 'idle' || cmsStatus.fabrics === 'loading') && visibleFabrics.length === 0 ? (
            <div className="space-y-4">
              <PageLoader variant="inline" delayMs={0} label="Loading Fabrics…" />
              <ProductGridSkeleton count={8} />
            </div>
          ) : cmsStatus.fabrics === 'error' && visibleFabrics.length === 0 ? (
            <SectionError
              message="Fabrics are temporarily unavailable."
              onRetry={() => fetchFabrics()}
            />
          ) : filteredFabrics.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D8D8D2] bg-[#F5F5F5]/50 py-14 text-center">
              <p className="font-display text-lg font-medium text-[#171717]">
                No matching fabrics found
              </p>
              <p className="mt-1 text-xs text-[#1F1F1F]">
                Try clearing your filter or add new fabrics from the Admin Dashboard.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setDiscountFilter('all');
                  setQuery('');
                }}
                className="mt-4 inline-flex h-9 items-center rounded-[3px] bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#8C7258]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4">
              {filteredFabrics.map((fabric) => {
                const { hasSale, savings, percentOff } = getDiscountMetrics(fabric);
                return (
                  <article key={fabric.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => setSelectedFabric(fabric)}
                      className="block w-full text-left focus:outline-none"
                    >
                      <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5]">
                        <BrandImage
                          src={fabric.image}
                          alt={fabric.name}
                          preset={fabric.imagePreset ?? 'center'}
                          className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                        />
                        {hasSale && percentOff > 0 && (
                          <span className="absolute top-2.5 left-2.5 bg-[#166534] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.04em] text-white tabular-nums">
                            {percentOff}% OFF
                          </span>
                        )}
                      </div>

                      <div className="pt-2.5">
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#777777]">
                          {fabric.category} · {fabric.weightGsm}
                        </p>
                        <h3 className="mt-0.5 truncate text-xs font-semibold uppercase tracking-[0.02em] text-[#171717] group-hover:underline group-hover:underline-offset-4">
                          {fabric.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-baseline gap-2 text-xs tabular-nums">
                          {hasSale && fabric.salePrice ? (
                            <>
                              <span className="text-[#888885] line-through">
                                {formatPrice(fabric.price, settings)}
                              </span>
                              <span className="font-medium text-[#171717]">
                                {formatPrice(fabric.salePrice, settings)}
                              </span>
                            </>
                          ) : (
                            <span className="font-medium text-[#171717]">
                              {formatPrice(fabric.price, settings)}
                            </span>
                          )}
                        </div>
                        {hasSale && (
                          <p className="mt-0.5 text-[11px] font-medium text-[#166534] tabular-nums">
                            Save {formatPrice(savings, settings)} · {percentOff}% OFF
                          </p>
                        )}
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. Admin-controlled ZAVRENO fabrics branding section */}
      {fabricsBranding.visible &&
        (hasCachedCms.fabricsBranding ||
          cmsStatus.fabricsBranding === 'success' ||
          cmsStatus.fabricsBranding === 'error') && (
        <section className="border-t border-[#E8E3DC] bg-[#F5F5F5]/55 py-10 md:py-14">
          <div className="mz-container">
            <div className="grid grid-cols-1 items-center gap-6 border border-[#E8E3DC] bg-white p-5 sm:gap-8 sm:p-6 md:p-10 lg:grid-cols-12 lg:gap-10 lg:p-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#6B6B6B]">
                  {fabricsBranding.eyebrow}
                </p>
                <h2 className="mt-2 font-display text-2xl font-medium leading-tight tracking-[-0.015em] text-[#171717] md:text-3xl">
                  {fabricsBranding.heading}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#444441]">
                  {fabricsBranding.body}
                </p>

                {homeApprovedFabrics.length > 0 && (
                  <div className="mt-5 border-t border-[#E8E3DC] pt-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#6B6B6B]">
                      Approved for Homepage Branding ({homeApprovedFabrics.length})
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {homeApprovedFabrics.map((fab) => (
                        <button
                          key={fab.id}
                          type="button"
                          onClick={() => setSelectedFabric(fab)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F5F5F5]/60 px-3 py-1 text-[11px] font-medium text-[#171717] transition-colors hover:border-[#171717]"
                        >
                          <Check className="h-3 w-3 text-[#166534]" />
                          <span>{fab.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {fabricsBranding.ctaText && (
                  <Link
                    to={getSafeLink(fabricsBranding.ctaLink)}
                    className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#8C7258]"
                  >
                    {fabricsBranding.ctaText}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#E8E3DC] sm:col-span-2 lg:aspect-[16/9]">
                  <BrandImage
                    src={fabricsBranding.image}
                    alt={fabricsBranding.heading}
                    preset="center"
                  />
                </div>
                {homeApprovedFabrics.slice(0, 2).map((fab) => (
                  <button
                    key={fab.id}
                    type="button"
                    onClick={() => setSelectedFabric(fab)}
                    className="group relative aspect-[16/10] overflow-hidden rounded-lg bg-[#E8E3DC] text-left"
                  >
                    <BrandImage
                      src={fab.image}
                      alt={fab.name}
                      preset={fab.imagePreset ?? 'center'}
                      className="transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                      <p className="text-[10px] uppercase tracking-[0.1em] text-white/80">
                        Home Approved · {fab.weightGsm}
                      </p>
                      <p className="truncate text-xs font-medium">{fab.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. Garment Longevity & Care Strip */}
      <section className="border-t border-[#E8E3DC] bg-white py-10 md:py-12">
        <div className="mz-container">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.12em] text-[#6B6B6B]">
                Garment Longevity
              </p>
              <h2 className="mt-1 font-display text-2xl font-medium text-[#171717]">
                Care Standards Across Every Fabric
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] underline underline-offset-4 hover:text-[#8C7258]"
            >
              Browse All Garments <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Droplets,
                title: 'Wash Cold, Inside Out',
                text: 'Low-temperature cycles preserve fiber tensile strength, surface finish, and deep tonal dye saturation across cotton jersey and fleece.',
              },
              {
                icon: Wind,
                title: 'Dry Flat Away From Heat',
                text: 'Reshape heavy 450 GSM fleece and combed jersey while damp and dry flat in shade to avoid collar distortion or shrinkage.',
              },
              {
                icon: ShieldCheck,
                title: 'Steam & Reverse Press',
                text: 'Use gentle vertical steam on crisp cotton poplin shirts and press gabardine trousers along the pleat with a protective cloth.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#E8E3DC] bg-[#F5F5F5]/40 p-5"
                >
                  <Icon className="h-4 w-4 text-[#8C7258]" />
                  <h3 className="mt-3 font-display text-base font-medium text-[#171717]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1F1F1F]">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Fabric Details & Matching Products Popup Modal */}
      <Modal
        open={Boolean(selectedFabric)}
        onClose={() => setSelectedFabric(null)}
        title={selectedFabric?.name ?? ''}
        subtitle={
          selectedFabric
            ? `${selectedFabric.category} · ${selectedFabric.weightGsm} · ${selectedFabric.composition}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedFabric && (() => {
          const { hasSale, savings, percentOff } = getDiscountMetrics(selectedFabric);
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#F5F5F5] sm:col-span-5">
                  <BrandImage
                    src={selectedFabric.image}
                    alt={selectedFabric.name}
                    preset={selectedFabric.imagePreset ?? 'center'}
                  />
                  {hasSale && percentOff > 0 && (
                    <span className="absolute top-2.5 left-2.5 bg-[#166534] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.04em] text-white tabular-nums">
                      {percentOff}% OFF
                    </span>
                  )}
                </div>

                <div className="flex flex-col justify-between space-y-4 sm:col-span-7">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
                      {hasSale && selectedFabric.salePrice ? (
                        <>
                          <span className="font-display text-xl font-medium text-[#171717]">
                            {formatPrice(selectedFabric.salePrice, settings)}
                          </span>
                          <span className="text-sm text-[#888885] line-through">
                            {formatPrice(selectedFabric.price, settings)}
                          </span>
                          <span className="text-xs font-medium text-[#166534]">
                            Save {formatPrice(savings, settings)}
                          </span>
                        </>
                      ) : (
                        <span className="font-display text-xl font-medium text-[#171717]">
                          {formatPrice(selectedFabric.price, settings)}
                        </span>
                      )}
                    </div>

                    <p className="text-sm leading-relaxed text-[#444441]">
                      {selectedFabric.description}
                    </p>

                    <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E8E3DC] bg-[#F5F5F5]/60 p-3.5 text-xs">
                      <div>
                        <dt className="text-[11px] text-[#1F1F1F]">Weight</dt>
                        <dd className="mt-0.5 font-mono font-medium text-[#171717]">
                          {selectedFabric.weightGsm}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#1F1F1F]">Season</dt>
                        <dd className="mt-0.5 font-medium text-[#171717]">
                          {selectedFabric.season}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#1F1F1F]">Swatch Tone</dt>
                        <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-[#171717]">
                          <svg viewBox="0 0 12 12" className="h-3 w-3 rounded-full border border-[#E8E3DC]">
                            <circle cx="6" cy="6" r="6" fill={selectedFabric.swatchHex} />
                          </svg>
                          {selectedFabric.swatchHex}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#1F1F1F]">Composition</dt>
                        <dd className="mt-0.5 text-[#171717]">{selectedFabric.composition}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[11px] text-[#1F1F1F]">Handfeel</dt>
                        <dd className="mt-0.5 text-[#171717]">{selectedFabric.feel}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[11px] text-[#1F1F1F]">Recommended Care</dt>
                        <dd className="mt-0.5 text-[#171717]">{selectedFabric.careSummary}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAddFabricCutToBag(selectedFabric)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#8C7258]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Add Unstitched Cut to Bag
                    </button>
                    {selectedFabric.approvedForHome && (
                      <span className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E8E3DC] bg-[#F5F5F5] px-3 text-[11px] font-medium text-[#8C7258]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Featured on Home
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E8E3DC] pt-4">
                <h3 className="font-display text-sm font-medium text-[#171717]">
                  Garments Crafted in This Fabric ({selectedMatches.length})
                </h3>
                {selectedMatches.length === 0 ? (
                  <p className="mt-2 text-xs text-[#1F1F1F]">
                    No active catalog pieces currently reference this fabric keyword.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {selectedMatches.map((prod) => (
                      <Link
                        key={prod.id}
                        to={`/product/${prod.slug}`}
                        onClick={() => setSelectedFabric(null)}
                        className="flex items-center gap-3 rounded-lg border border-[#E8E3DC] p-2.5 transition-colors hover:border-[#171717]"
                      >
                        <div className="h-16 w-12 shrink-0 overflow-hidden rounded bg-[#F5F5F5]">
                          <BrandImage
                            src={prod.images[0]?.url}
                            alt={prod.title}
                            preset={prod.images[0]?.preset ?? 'center'}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#171717]">
                            {prod.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#1F1F1F]">{prod.fabric}</p>
                          <p className="mt-1 font-mono text-xs font-medium text-[#171717] tabular-nums">
                            {formatPrice(prod.salePrice ?? prod.price, settings)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
