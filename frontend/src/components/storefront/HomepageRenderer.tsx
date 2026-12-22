import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Quote, Star } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import type { Banner, HomepageSection } from '../../types';
import { cn, formatShortDate, getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { EmptyState, SectionError } from '../common/RecoveryUI';
import { PageLoader } from '../common/ZevranoLoader';
import {
  BannerSkeleton,
  CategoryGridSkeleton,
  ProductGridSkeleton,
  ReviewSkeleton,
} from '../common/Skeletons';
import { BannerBlock } from './BannerBlock';
import { CategorySlider } from './CategorySlider';
import { CollectionSlider } from './CollectionSlider';
import { HeroSlider } from './HeroSlider';
import { ProductCard } from './ProductCard';
import { ReviewSlider } from './ReviewSlider';

const STATIC_HOMEPAGE_LAYOUT: HomepageSection[] = [
  { id: 'layer-a-hero', type: 'hero_banner', label: 'Hero Banner', visible: true, order: 1 },
  {
    id: 'layer-a-cats',
    type: 'shop_by_category',
    label: 'Shop by Category',
    eyebrow: 'Departments',
    heading: 'Shop by Category',
    buttonText: 'Browse all',
    buttonLink: '/shop',
    visible: true,
    order: 2,
  },
  {
    id: 'layer-a-collections',
    type: 'men_women_split',
    label: 'Explore Collections',
    eyebrow: 'Curated Edits',
    heading: 'Explore Collections',
    buttonText: 'All collections',
    buttonLink: '/collections',
    visible: true,
    order: 3,
  },
  {
    id: 'layer-a-new',
    type: 'new_arrivals',
    label: 'New Arrivals',
    eyebrow: 'Latest Drop',
    heading: 'New Arrivals',
    buttonText: 'View all',
    buttonLink: '/shop?sort=newest',
    maxItems: 4,
    visible: true,
    order: 4,
  },
  {
    id: 'layer-a-featured',
    type: 'featured_products',
    label: 'Featured Collection',
    eyebrow: 'Selection',
    heading: 'Featured Pieces',
    buttonText: 'Shop featured',
    buttonLink: '/shop?sort=featured',
    maxItems: 4,
    visible: true,
    order: 5,
  },
  {
    id: 'layer-a-editorial',
    type: 'editorial_banner',
    label: 'Editorial Banner',
    eyebrow: 'ZEVRANO Studio',
    heading: 'Restrained. Architectural. Unhurried.',
    subheading: 'Daily uniform pieces shaped around calm proportion and heavyweight fabric construction.',
    buttonText: 'Explore Studio',
    buttonLink: '/about',
    image: STUDIO_ASSETS.womenEditorial,
    visible: true,
    order: 6,
  },
  {
    id: 'layer-a-promo',
    type: 'promotional_campaign',
    label: 'Seasonal Highlight',
    eyebrow: 'Wardrobe Edit',
    heading: 'Premium Quality Timeless Style',
    body: 'Designed in clean neutral tones to layer effortlessly across seasons.',
    buttonText: 'Shop Collection',
    buttonLink: '/collections',
    secondaryButtonText: 'Shop Now',
    secondaryButtonLink: '/shop',
    image: STUDIO_ASSETS.hoodieOlive,
    secondaryImage: STUDIO_ASSETS.menEditorial,
    visible: true,
    order: 7,
  },
  {
    id: 'layer-a-brand-story',
    type: 'brand_story',
    label: 'Brand Story',
    eyebrow: 'THE ZAVRANO STANDARD',
    heading: 'Designed around restraint, weight, and everyday clarity',
    body: 'Every ZAVRANO silhouette begins with textile density, clean architectural seams, and a calm neutral palette built to hold its shape season after season.',
    buttonText: 'Our Story',
    buttonLink: '/about',
    visible: true,
    order: 8,
  },
  {
    id: 'layer-a-reviews',
    type: 'customer_reviews',
    label: 'Customer Reviews',
    eyebrow: 'Client Voices',
    heading: 'Verified Customer Reviews',
    subheading: 'Honest feedback on fit, fabric density, and everyday craftsmanship.',
    buttonText: 'Shop All Pieces',
    buttonLink: '/shop',
    maxItems: 6,
    visible: true,
    order: 9,
  },
  {
    id: 'layer-a-footer-banner',
    type: 'full_width_brand_banner',
    label: 'Brand Footer Banner',
    eyebrow: 'Restrained. Architectural. Unhurried.',
    heading: 'ZEVRANO',
    subheading: 'Contemporary silhouettes crafted around clean proportion, dense textiles, and everyday clarity.',
    buttonText: 'Explore Collections',
    buttonLink: '/collections',
    image: STUDIO_ASSETS.brandBanner,
    visible: true,
    order: 10,
  },
];

const STATIC_FALLBACK_HERO: Banner = {
  id: 'layer-a-static-hero',
  name: 'ZEVRANO Studio Campaign',
  desktopImage: STUDIO_ASSETS.heroCampaign,
  mobileImage: STUDIO_ASSETS.heroCampaign,
  heading: 'New Season, Timeless Form',
  subtitle: 'ZEVRANO STUDIO · CONTEMPORARY APPAREL',
  description:
    'Architectural silhouettes, heavyweight textiles, and calm neutral tones crafted for everyday wear.',
  buttonText: 'Shop Collection',
  buttonLink: '/shop',
  secondaryButtonText: 'Explore Edits',
  secondaryButtonLink: '/collections',
  textAlignment: 'left',
  imagePosition: 'top',
  overlayStrength: 45,
  textTheme: 'light',
  location: 'homepage_hero',
  displayOrder: 1,
  visible: true,
};

const STATIC_DEPARTMENT_LINKS = [
  { id: 'dept-men', title: 'Menswear', subtitle: 'Structured silhouettes', link: '/men', image: STUDIO_ASSETS.menEditorial },
  { id: 'dept-women', title: 'Womenswear', subtitle: 'Tailored layering', link: '/women', image: STUDIO_ASSETS.womenEditorial },
  { id: 'dept-shop', title: 'All Pieces', subtitle: 'Full catalog', link: '/shop', image: STUDIO_ASSETS.shirtTrousers },
  { id: 'dept-fabrics', title: 'Studio Fabrics', subtitle: 'Textiles & GSM', link: '/fabrics', image: STUDIO_ASSETS.hoodieOlive },
];

interface HomepageRendererProps {
  sections?: HomepageSection[];
  previewMode?: boolean;
}

function SectionHeader({
  eyebrow,
  heading,
  subheading,
  buttonText,
  buttonLink,
  previewMode,
}: {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  buttonText?: string;
  buttonLink?: string;
  previewMode?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#E8E8E5] pb-4 sm:flex-row sm:items-end sm:justify-between md:mb-8">
      <div className="max-w-xl">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">
            {eyebrow}
          </p>
        )}
        {heading && (
          <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-[30px]">
            {heading}
          </h2>
        )}
        {subheading && (
          <p className="mt-1.5 text-sm text-[#666663]">{subheading}</p>
        )}
      </div>
      {buttonText && (
        <Link
          to={previewMode ? '#' : getSafeLink(buttonLink)}
          className="group inline-flex items-center gap-1.5 self-start text-xs font-medium tracking-wide text-[#171717] transition-colors hover:text-[#343B2E] whitespace-nowrap shrink-0 sm:self-end"
        >
          <span className="border-b border-[#171717]/40 pb-0.5 transition-colors group-hover:border-[#343B2E]">
            {buttonText}
          </span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function HomepageRenderer({ sections: customSections, previewMode = false }: HomepageRendererProps) {
  const settings = useCmsStore((s) => s.settings);
  const storeSections = useCmsStore((s) => s.homepageSections);
  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const normalizeBrandCopy = (text: string) => text.replace(/\bMUZAVE\b/gi, brandName);
  const banners = useCmsStore((s) => s.banners);
  const fabrics = useCmsStore((s) => s.fabrics);
  const fabricsBranding = useCmsStore((s) => s.fabricsBranding);
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const collections = useCatalogStore((s) => s.collections);
  const reviews = useCatalogStore((s) => s.reviews);
  const catalogStatus = useCatalogStore((s) => s.resourceStatus);
  const fetchProducts = useCatalogStore((s) => s.fetchProducts);
  const fetchCategories = useCatalogStore((s) => s.fetchCategories);
  const fetchCollections = useCatalogStore((s) => s.fetchCollections);
  const fetchReviews = useCatalogStore((s) => s.fetchReviews);
  const [featuredTab, setFeaturedTab] = useState<'all' | 'men' | 'women' | 'new'>('all');

  const approvedHomeFabrics = [...fabrics]
    .filter((f) => f.visible && f.approvedForHome)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  // Layer A fallback: never collapse the storefront homepage when backend/sections are loading or offline
  const sourceSections =
    customSections ?? (storeSections.length > 0 ? storeSections : STATIC_HOMEPAGE_LAYOUT);

  const orderedSections = [...sourceSections]
    .filter((s) => s.visible)
    .sort((a, b) => a.order - b.order);

  const activeProducts = products
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const resolveHeroSlides = (section: HomepageSection): Banner[] => {
    const heroBanners = banners
      .filter((b) => b.location === 'homepage_hero' && b.visible)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    if (section.bannerId) {
      const linked = banners.find((b) => b.id === section.bannerId && b.visible);
      if (linked) {
        const rest = heroBanners.filter((b) => b.id !== linked.id);
        return [linked, ...rest];
      }
    }

    if (heroBanners.length > 0) return heroBanners;

    if (section.image || section.heading) {
      return [
        {
          id: section.id,
          name: section.label,
          desktopImage: section.image ?? STUDIO_ASSETS.heroCampaign,
          mobileImage: section.mobileImage ?? section.image ?? STUDIO_ASSETS.heroCampaign,
          heading: section.heading ?? '',
          subtitle: section.eyebrow ?? '',
          description: section.subheading ?? section.body ?? '',
          buttonText: section.buttonText ?? '',
          buttonLink: section.buttonLink ?? '/shop',
          secondaryButtonText: section.secondaryButtonText,
          secondaryButtonLink: section.secondaryButtonLink,
          textAlignment: section.textAlignment ?? 'left',
          imagePosition: 'center',
          overlayStrength: section.overlayStrength ?? 35,
          textTheme: section.textTheme ?? 'dark',
          location: 'homepage_hero',
          displayOrder: 1,
          visible: true,
        },
      ];
    }

    return [STATIC_FALLBACK_HERO];
  };

  const resolveBanner = (
    section: HomepageSection,
    fallbackLocation: Banner['location']
  ): Banner | null => {
    if (section.bannerId) {
      const found = banners.find((b) => b.id === section.bannerId && b.visible);
      if (found) return found;
    }
    if (section.image || section.heading) {
      return {
        id: section.id,
        name: section.label,
        desktopImage: section.image ?? STUDIO_ASSETS.heroCampaign,
        mobileImage: section.mobileImage ?? section.image ?? STUDIO_ASSETS.heroCampaign,
        heading: section.heading ?? '',
        subtitle: section.eyebrow ?? '',
        description: section.subheading ?? section.body ?? '',
        buttonText: section.buttonText ?? '',
        buttonLink: section.buttonLink ?? '/shop',
        secondaryButtonText: section.secondaryButtonText,
        secondaryButtonLink: section.secondaryButtonLink,
        textAlignment: section.textAlignment ?? 'left',
        imagePosition: 'center',
        overlayStrength: section.overlayStrength ?? 45,
        textTheme: section.textTheme ?? 'light',
        location: fallbackLocation,
        displayOrder: 1,
        visible: true,
      };
    }
    return (
      banners
        .filter((b) => b.location === fallbackLocation && b.visible)
        .sort((a, b) => a.displayOrder - b.displayOrder)[0] ?? null
    );
  };

  if (orderedSections.length === 0 && previewMode) {
    return (
      <div className="mz-container py-20 text-center">
        <h2 className="font-display text-2xl font-medium text-[#171717]">
          No visible homepage sections
        </h2>
        <p className="mt-2 text-sm text-[#1F1F1F]">
          Enable or add sections inside the Visual Homepage Builder in the Admin Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white">
      {orderedSections.map((section) => {
        switch (section.type) {
          case 'hero_banner': {
            const slides = resolveHeroSlides(section);
            return (
              <HeroSlider
                key={section.id}
                slides={slides.length > 0 ? slides : [STATIC_FALLBACK_HERO]}
                previewMode={previewMode}
              />
            );
          }

          case 'men_women_split': {
            const visibleCols = collections.filter((c) => c.visible);
            if (visibleCols.length > 0) {
              return (
                <CollectionSlider
                  key={section.id}
                  eyebrow={section.eyebrow || 'Curated Edits'}
                  heading={section.heading || 'Explore Collections'}
                  buttonText={section.buttonText || 'All collections'}
                  buttonLink={section.buttonLink || '/collections'}
                  previewMode={previewMode}
                />
              );
            }

            const colState = catalogStatus.collections;
            return (
              <section key={section.id} className="pt-5 pb-6 md:pt-6 md:pb-8">
                <div className="mz-container">
                  <SectionHeader
                    eyebrow={section.eyebrow || 'Curated Edits'}
                    heading={section.heading || 'Explore Collections'}
                    buttonText={section.buttonText || 'All collections'}
                    buttonLink={section.buttonLink || '/collections'}
                    previewMode={previewMode}
                  />
                  {colState === 'loading' || colState === 'idle' ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <BannerSkeleton compact />
                      <div className="hidden sm:block">
                        <BannerSkeleton compact />
                      </div>
                      <div className="hidden lg:block">
                        <BannerSkeleton compact />
                      </div>
                    </div>
                  ) : colState === 'error' ? (
                    <SectionError
                      message="Collections are temporarily unavailable."
                      onRetry={() => fetchCollections()}
                    />
                  ) : (
                    <EmptyState
                      title="No collections published yet"
                      description="Curated collections published in Admin will appear here."
                    />
                  )}
                </div>
              </section>
            );
          }

          case 'new_arrivals': {
            const limit = section.maxItems ?? 4;
            const pickedNew = activeProducts.filter((p) => p.newArrival);
            const newBackfill =
              pickedNew.length < limit
                ? activeProducts.filter((p) => !pickedNew.some((np) => np.id === p.id))
                : [];
            const list =
              section.productIds && section.productIds.length > 0
                ? section.productIds
                    .map((id) => activeProducts.find((p) => p.id === id))
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                    .slice(0, limit)
                : [...pickedNew, ...newBackfill].slice(0, limit);

            const prodState = catalogStatus.products;
            return (
              <section key={section.id} className="mz-section">
                <div className="mz-container">
                  <SectionHeader
                    eyebrow={section.eyebrow}
                    heading={section.heading ?? 'New Arrivals'}
                    subheading={section.subheading}
                    buttonText={section.buttonText ?? 'View all'}
                    buttonLink={section.buttonLink ?? '/collections/new-season'}
                    previewMode={previewMode}
                  />
                  {list.length > 0 ? (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-5">
                      {list.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          previewMode={previewMode}
                        />
                      ))}
                    </div>
                  ) : prodState === 'loading' || prodState === 'idle' ? (
                    <div className="space-y-4">
                      <PageLoader variant="inline" delayMs={0} label="Loading New Arrivals…" />
                      <ProductGridSkeleton count={limit} />
                    </div>
                  ) : prodState === 'error' ? (
                    <SectionError
                      message="Products are temporarily unavailable."
                      onRetry={() => fetchProducts()}
                    />
                  ) : (
                    <EmptyState
                      title="New arrivals coming soon"
                      description="Fresh seasonal pieces added in Admin will display here."
                    />
                  )}
                </div>
              </section>
            );
          }

          case 'shop_by_category': {
            const visibleCats =
              section.categoryIds && section.categoryIds.length > 0
                ? section.categoryIds
                    .map((id) =>
                      categories.find((c) => c.id === id && c.enabled && !c.archived)
                    )
                    .filter((c): c is NonNullable<typeof c> => Boolean(c))
                : categories
                    .filter((c) => c.enabled && !c.archived && c.showOnHomepage)
                    .sort((a, b) => a.displayOrder - b.displayOrder);

            if (visibleCats.length > 0) {
              return (
                <CategorySlider
                  key={section.id}
                  categories={visibleCats}
                  products={activeProducts}
                  eyebrow={section.eyebrow || 'Departments'}
                  heading={section.heading ?? 'Shop by Category'}
                  subheading={section.subheading}
                  buttonText={section.buttonText ?? 'Browse all'}
                  buttonLink={section.buttonLink ?? '/shop'}
                  previewMode={previewMode}
                />
              );
            }

            const catState = catalogStatus.categories;
            return (
              <section key={section.id} className="mz-section bg-white">
                <div className="mz-container">
                  <SectionHeader
                    eyebrow={section.eyebrow || 'Departments'}
                    heading={section.heading ?? 'Shop by Category'}
                    subheading={section.subheading}
                    buttonText={section.buttonText ?? 'Browse all'}
                    buttonLink={section.buttonLink ?? '/shop'}
                    previewMode={previewMode}
                  />
                  {catState === 'loading' || catState === 'idle' ? (
                    <div className="space-y-4">
                      <PageLoader variant="inline" delayMs={0} label="Loading Categories…" />
                      <CategoryGridSkeleton count={4} />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {catState === 'error' && (
                        <SectionError
                          message="Dynamic categories are temporarily unavailable. Explore our core departments below."
                          onRetry={() => fetchCategories()}
                        />
                      )}
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        {STATIC_DEPARTMENT_LINKS.map((dept) => (
                          <Link
                            key={dept.id}
                            to={previewMode ? '#' : dept.link}
                            className="group relative block transition-transform duration-300 hover:-translate-y-1"
                          >
                            <div className="overflow-hidden rounded-xl border border-[#171717]/15 bg-[#171717]">
                              <div className="aspect-[3/4] overflow-hidden bg-[#F6F2EB]">
                                <BrandImage
                                  src={dept.image}
                                  alt={dept.title}
                                  preset="top"
                                  fit="contain"
                                  className="transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              </div>
                              <div className="bg-[#171717] px-3 py-3 text-center">
                                <h3 className="truncate font-display text-xs font-semibold uppercase tracking-[0.1em] text-white">
                                  {dept.title}
                                </h3>
                                <p className="mt-0.5 text-[10px] text-white/65">{dept.subtitle}</p>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'featured_products': {
            const limit = section.maxItems ?? 4;
            const baseFeatured =
              section.productIds && section.productIds.length > 0
                ? section.productIds
                    .map((id) => activeProducts.find((p) => p.id === id))
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                : activeProducts.filter((p) => p.featured);

            const pool = baseFeatured.length > 0 ? baseFeatured : activeProducts;
            const filtered = pool.filter((p) => {
              if (featuredTab === 'men') return p.department === 'men' || p.department === 'unisex';
              if (featuredTab === 'women') return p.department === 'women' || p.department === 'unisex';
              if (featuredTab === 'new') return p.newArrival;
              return true;
            });
            const primaryList = filtered.length > 0 ? filtered : pool;
            const featuredBackfill =
              featuredTab === 'all' &&
              !(section.productIds && section.productIds.length > 0) &&
              primaryList.length < limit
                ? activeProducts.filter((p) => !primaryList.some((fp) => fp.id === p.id))
                : [];
            const list = [...primaryList, ...featuredBackfill].slice(0, limit);
            const prodState = catalogStatus.products;

            return (
              <section key={section.id} className="mz-section">
                <div className="mz-container">
                  <div className="mb-6 flex flex-col gap-4 border-b border-[#E8E3DC] pb-4 lg:flex-row lg:items-end lg:justify-between md:mb-8">
                    <div className="max-w-xl">
                      {section.eyebrow && (
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B6B6B]">
                          {section.eyebrow}
                        </p>
                      )}
                      <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-[30px]">
                        {section.heading ?? 'Featured Products'}
                      </h2>
                      {section.subheading && (
                        <p className="mt-1.5 text-sm text-[#1F1F1F]">{section.subheading}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#F7F7F7] p-1">
                        {([
                          ['all', 'All'],
                          ['men', 'Men'],
                          ['women', 'Women'],
                          ['new', 'New Arrivals'],
                        ] as const).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setFeaturedTab(key)}
                            className={cn(
                              'rounded-full px-3.5 py-1 text-xs font-medium transition-colors',
                              featuredTab === key
                                ? 'bg-[#171717] text-white'
                                : 'text-[#77736D] hover:text-[#171717]'
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {(section.buttonText ?? 'Shop featured') && (
                        <Link
                          to={previewMode ? '#' : getSafeLink(section.buttonLink ?? '/shop?sort=featured')}
                          className="group inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#171717] transition-colors hover:text-[#111111] whitespace-nowrap shrink-0"
                        >
                          <span className="border-b border-[#171717]/40 pb-0.5 transition-colors group-hover:border-[#8C7258]">
                            {section.buttonText ?? 'Shop featured'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {list.length > 0 ? (
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-5">
                      {list.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          previewMode={previewMode}
                        />
                      ))}
                    </div>
                  ) : prodState === 'loading' || prodState === 'idle' ? (
                    <div className="space-y-4">
                      <PageLoader variant="inline" delayMs={0} label="Loading Featured Pieces…" />
                      <ProductGridSkeleton count={limit} />
                    </div>
                  ) : prodState === 'error' ? (
                    <SectionError
                      message="Products are temporarily unavailable."
                      onRetry={() => fetchProducts()}
                    />
                  ) : (
                    <EmptyState
                      title="No featured products published yet"
                      description="Featured pieces selected in Admin will appear in this showcase."
                    />
                  )}
                </div>
              </section>
            );
          }

          case 'editorial_banner': {
            const banner = resolveBanner(section, 'editorial_section') ?? {
              ...STATIC_FALLBACK_HERO,
              id: 'layer-a-editorial-fallback',
              desktopImage: STUDIO_ASSETS.womenEditorial,
              mobileImage: STUDIO_ASSETS.womenEditorial,
              subtitle: 'ZEVRANO STUDIO',
              heading: 'Restrained. Architectural. Unhurried.',
              description:
                'Daily uniform pieces shaped around calm proportion and heavyweight fabric construction.',
              buttonText: 'Our Story',
              buttonLink: '/about',
              secondaryButtonText: '',
            };
            return (
              <section key={section.id} className="py-2 md:py-4">
                <div className="mz-container">
                  <div className="overflow-hidden rounded-2xl border border-[#E8E3DC]">
                    <BannerBlock
                      banner={banner}
                      variant="editorial"
                      previewMode={previewMode}
                    />
                  </div>
                </div>
              </section>
            );
          }

          case 'brand_story': {
            const brandingCards =
              approvedHomeFabrics.length > 0
                ? approvedHomeFabrics.slice(0, 4).map((fab) => ({
                    id: fab.id,
                    image: fab.image,
                    preset: fab.imagePreset ?? 'center',
                    title: fab.name,
                    subtitle: `${fab.category} · ${fab.weightGsm}`,
                    badge: fab.season || 'Studio Textile',
                    link: '/fabrics#fabric-catalog',
                  }))
                : [
                    {
                      id: 'default-1',
                      image:
                        section.image ||
                        fabricsBranding.image ||
                        STUDIO_ASSETS.womenEditorial,
                      preset: 'top' as const,
                      title: `${brandName} Tailoring Study`,
                      subtitle: 'Brand Identity · Heavyweight Drape',
                      badge: 'Atelier Form',
                      link: section.buttonLink ?? '/about',
                    },
                    {
                      id: 'default-2',
                      image: section.secondaryImage || STUDIO_ASSETS.shirtTrousers,
                      preset: 'top' as const,
                      title: `${brandName} Layering Silhouette`,
                      subtitle: 'Studio Form · Everyday Restraint',
                      badge: 'Craft Study',
                      link: section.buttonLink ?? '/about',
                    },
                  ];

            const brandStoryEyebrow = normalizeBrandCopy(
              section.eyebrow || fabricsBranding.eyebrow || `THE ${brandName.toUpperCase()} STANDARD`
            );
            const brandStoryHeading = normalizeBrandCopy(
              section.heading ||
                fabricsBranding.heading ||
                'Designed around restraint, weight, and everyday clarity'
            );
            const brandStoryBody = normalizeBrandCopy(
              section.body ||
                fabricsBranding.body ||
                `Every ${brandName} silhouette starts with textile density, clean architectural seams, and a calm neutral palette built to hold its structure across seasons.`
            );
            const primaryStoryImage =
              section.image || fabricsBranding.image || STUDIO_ASSETS.womenEditorial;
            const secondaryStoryImage =
              section.secondaryImage || STUDIO_ASSETS.shirtTrousers;
            const storyCtaText = section.buttonText || fabricsBranding.ctaText;
            const storyCtaLink = section.buttonLink || fabricsBranding.ctaLink || '/about';

            return (
              <section
                key={section.id}
                className="border-y border-[#E8E3DC] bg-[#F6F5F1] py-14 md:py-20 lg:py-24"
              >
                <div className="mz-container">
                  <div className="mb-7 flex items-center justify-between gap-4 border-b border-[#E2DED6] pb-4 md:mb-10">
                    <div className="flex items-center gap-3">
                      <span className="h-px w-7 bg-[#626B55]" />
                      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#626B55]">
                        {brandStoryEyebrow}
                      </p>
                    </div>
                    <span className="hidden font-display text-[11px] tracking-[0.2em] text-[#9A968D] sm:block">
                      {brandName} · ATELIER NOTES
                    </span>
                  </div>

                  <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
                    <div className="group relative min-h-[380px] overflow-hidden rounded-2xl bg-[#E9E5DE] sm:min-h-[500px] lg:col-span-7 lg:min-h-[580px]">
                      <BrandImage
                        src={primaryStoryImage}
                        fallbackSrc={STUDIO_ASSETS.womenEditorial}
                        alt={brandStoryHeading}
                        preset="top"
                        loading="eager"
                        className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171717]/35 via-transparent to-transparent" />

                      <div className="absolute bottom-5 left-5 rounded-full border border-white/40 bg-[#171717]/55 px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                        Form · Fabric · Function
                      </div>

                      <div className="absolute bottom-4 right-4 hidden w-[42%] max-w-[240px] overflow-hidden rounded-xl border-4 border-[#F6F5F1] bg-[#F6F5F1] shadow-[0_12px_32px_rgba(23,23,23,0.18)] sm:block">
                        <div className="aspect-[4/5] w-full overflow-hidden">
                          <BrandImage
                            src={secondaryStoryImage}
                            fallbackSrc={STUDIO_ASSETS.shirtTrousers}
                            alt={`${brandName} craft study`}
                            preset="top"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl bg-[#171717] p-7 text-white sm:p-9 lg:col-span-5 lg:p-10">
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#D8C5A3]">
                          Our Philosophy
                        </p>
                        <h2 className="mt-4 font-display text-[28px] font-medium leading-[1.14] tracking-[-0.02em] text-white sm:text-[34px] lg:text-[38px]">
                          {brandStoryHeading}
                        </h2>
                        <div className="mt-5 h-px w-12 bg-[#D8C5A3]/70" />
                        <p className="mt-5 text-sm leading-7 text-white/75">{brandStoryBody}</p>
                      </div>

                      <div className="mt-9">
                        <div className="grid grid-cols-1 gap-3 border-y border-white/15 py-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-2.5">
                          {[
                            { no: '01', label: 'Proportion', detail: 'Balanced architectural blocks' },
                            { no: '02', label: 'Material', detail: 'Dense cotton & structured twill' },
                            { no: '03', label: 'Palette', detail: 'Calm tonal cohesion' },
                          ].map((pillar) => (
                            <div key={pillar.no} className="flex items-baseline gap-3">
                              <span className="font-mono text-[10px] text-[#D8C5A3]">{pillar.no}</span>
                              <div>
                                <p className="text-xs font-medium text-white">{pillar.label}</p>
                                <p className="mt-0.5 text-[11px] text-white/55">{pillar.detail}</p>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                          {storyCtaText && (
                            <Link
                              to={previewMode ? '#' : getSafeLink(storyCtaLink)}
                              className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#E5E5E0]"
                            >
                              <span>{storyCtaText}</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                            </Link>
                          )}
                          <Link
                            to={previewMode ? '#' : '/fabrics'}
                            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-6 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/10"
                          >
                            Explore Fabrics
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[#E2DED6] bg-[#E2DED6] sm:grid-cols-2 lg:grid-cols-4">
                    {brandingCards.slice(0, 4).map((item) => (
                      <Link
                        key={item.id}
                        to={previewMode ? '#' : getSafeLink(item.link)}
                        className="group flex items-center gap-3.5 bg-[#FAF9F6] p-4 transition-colors hover:bg-white"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#E9E5DE]">
                          <BrandImage
                            src={item.image}
                            fallbackSrc={STUDIO_ASSETS.womenEditorial}
                            alt={item.title}
                            preset={item.preset}
                            className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#171717]">{item.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-[#77736D]">{item.subtitle}</p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A968D] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#171717]" />
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          case 'customer_reviews': {
            const approved = reviews
              .filter((r) => r.status === 'approved')
              .slice(0, section.maxItems ?? 12);

            if (approved.length > 0) {
              return (
                <ReviewSlider
                  key={section.id}
                  reviews={approved}
                  brandName={brandName}
                  eyebrow={section.eyebrow || 'Client Voices'}
                  heading={section.heading || 'Verified Customer Reviews'}
                  subheading={section.subheading || section.body}
                  buttonText={section.buttonText || 'Shop All Pieces'}
                  buttonLink={section.buttonLink || '/shop'}
                  previewMode={previewMode}
                />
              );
            }

            return (
              <section key={section.id} className="mz-section border-t border-[#E8E3DC] bg-[#F8F7F4]">
                <div className="mz-container">
                  <div className="border-b border-[#E5E4DE] pb-5">
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6B6B6B]">
                      {section.eyebrow || 'Client Voices'}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-3xl">
                      {section.heading || 'Verified Customer Reviews'}
                    </h2>
                  </div>

                  {catalogStatus.reviews === 'loading' || catalogStatus.reviews === 'idle' ? (
                    <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                      <ReviewSkeleton />
                      <ReviewSkeleton />
                      <div className="hidden lg:block">
                        <ReviewSkeleton />
                      </div>
                    </div>
                  ) : catalogStatus.reviews === 'error' ? (
                    <div className="mt-7">
                      <SectionError
                        message="Customer reviews are temporarily unavailable."
                        onRetry={() => fetchReviews()}
                      />
                    </div>
                  ) : (
                    <EmptyState
                      className="mt-7 bg-white"
                      title="No approved reviews published yet"
                      description="Customer reviews submitted on product pages appear here once approved in Admin."
                    />
                  )}
                </div>
              </section>
            );
          }

          case 'promotional_campaign': {
            const secondaryVisual =
              section.secondaryImage ||
              activeProducts.find((p) => p.salePrice && p.salePrice < p.price)?.images[0]?.url ||
              STUDIO_ASSETS.menEditorial;

            return (
              <section key={section.id} className="mz-section">
                <div className="mz-container">
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    {/* Primary Dark Editorial Campaign Card */}
                    <div className="group relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-2xl border border-[#2A2A27] bg-[#171717] p-6 text-white sm:min-h-[320px] sm:p-8 lg:col-span-6 lg:p-10">
                      <BrandImage
                        src={section.image ?? STUDIO_ASSETS.hoodieOlive}
                        fallbackSrc={STUDIO_ASSETS.hoodieOlive}
                        alt={section.heading ?? 'Campaign visual'}
                        preset="top"
                        className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#171717]/95 via-[#171717]/75 to-[#171717]/25" />

                      <div className="relative z-10 max-w-sm">
                        {section.eyebrow && (
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#D8C5A3]">
                            {section.eyebrow}
                          </p>
                        )}
                        <h2 className="mt-2 font-display text-2xl font-medium leading-[1.12] tracking-[-0.015em] text-white sm:text-3xl">
                          {section.heading ?? 'Premium Quality Timeless Style'}
                        </h2>
                        {section.body && (
                          <p className="mt-3 text-xs leading-relaxed text-white/80 sm:text-sm">
                            {section.body}
                          </p>
                        )}
                      </div>

                      <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3">
                        <Link
                          to={previewMode ? '#' : getSafeLink(section.buttonLink ?? '/collections')}
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E5E5E5]px-5 text-xs font-semibold text-[#171717] transition-colors hover:bg-white"
                        >
                          <span>{section.buttonText || 'Shop Collection'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Secondary Warm Contrast Offer Card */}
                    <div className="group relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E2DD] bg-[#ECEBE7] p-6 text-[#171717] sm:min-h-[320px] sm:p-8 lg:col-span-6 lg:p-10">
                      <BrandImage
                        src={secondaryVisual}
                        fallbackSrc={STUDIO_ASSETS.menEditorial}
                        alt={section.secondaryButtonText ?? 'Seasonal Capsule'}
                        preset="top"
                        className="absolute inset-0 h-full w-full object-cover object-right opacity-85 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#F3F2EE]/96 via-[#F3F2EE]/80 to-[#F3F2EE]/20" />

                      <div className="relative z-10 max-w-sm">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">
                          Seasonal Edit
                        </p>
                        <h3 className="mt-2 font-display text-2xl font-medium leading-[1.12] tracking-[-0.015em] text-[#171717] sm:text-3xl">
                          Everyday Tailored Essentials
                        </h3>
                        <p className="mt-3 text-xs leading-relaxed text-[#444441] sm:text-sm">
                          Explore refined wardrobe staples and new-season silhouettes crafted in heavyweight cotton jersey and structured twill.
                        </p>
                      </div>

                      <div className="relative z-10 mt-6">
                        <Link
                          to={previewMode ? '#' : getSafeLink(section.secondaryButtonLink ?? '/shop?sort=newest')}
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
                        >
                          <span>{section.secondaryButtonText || 'Shop Now'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          case 'full_width_brand_banner': {
            // Strictly a visual branding banner above footer — zero email/newsletter forms
            const banner = resolveBanner(section, 'above_footer') ?? {
              ...STATIC_FALLBACK_HERO,
              id: 'layer-a-brand-footer-fallback',
              desktopImage: STUDIO_ASSETS.brandBanner,
              mobileImage: STUDIO_ASSETS.brandBanner,
              subtitle: 'Restrained. Architectural. Unhurried.',
              heading: 'ZEVRANO',
              description:
                'Contemporary silhouettes shaped around clean proportion, dense textiles, and a calm neutral palette.',
              buttonText: 'Explore Collections',
              buttonLink: '/collections',
              secondaryButtonText: 'Shop All Pieces',
              secondaryButtonLink: '/shop',
            };
            return (
              <BannerBlock
                key={section.id}
                banner={banner}
                variant="brand_footer"
                previewMode={previewMode}
              />
            );
          }

          default:
            return null;
        }
      })}
    </div>
  );
}
