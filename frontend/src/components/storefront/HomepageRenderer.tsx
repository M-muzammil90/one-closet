import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Quote, Star } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import type { Banner, HomepageSection } from '../../types';
import { cn, formatShortDate, getSafeLink } from '../../utils/format';
import { BRAND_DESCRIPTION, normalizePublicBrandText, publicBrandName } from '../../utils/brand';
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
import BrandMarquee from './BrandMarquee';
import { CategorySlider } from './CategorySlider';
import { CollectionSlider } from './CollectionSlider';
import { HeroSlider } from './HeroSlider';
import { ProductCard } from './ProductCard';
import { ReviewSlider } from './ReviewSlider';
import TrustBenefits from './TrustBenefits';
const STATIC_HOMEPAGE_LAYOUT: HomepageSection[] = [
  { id: 'layer-a-hero', type: 'hero_banner', label: 'Hero Banner', visible: true, order: 1 },
  { id: 'layer-a-brand-marquee', type: 'brand_marquee', label: 'Brand Marquee', visible: true, order: 1.5 },
  { id: 'layer-a-trust-benefits', type: 'trust_benefits', label: 'Trust Benefits', visible: true, order: 2 },
  {
    id: 'layer-a-cats',
    type: 'shop_by_category',
    label: 'Shop by Category',
    eyebrow: 'Departments',
    heading: 'Shop by Category',
    buttonText: 'Browse all',
    buttonLink: '/shop',
    visible: true,
    order: 3,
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
    order: 4,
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
    order: 5,
  },
  {
    id: 'layer-a-brand-story',
    type: 'brand_story',
    label: 'Brand Story',
    eyebrow: 'The ZAVRENO Standard',
    heading: 'Designed with restraint. Built to last.',
    subheading: 'A quieter approach to modern clothing.',
    body: BRAND_DESCRIPTION,
    buttonText: 'Our Story',
    buttonLink: '/about',
    image: STUDIO_ASSETS.womenEditorial,
    secondaryImage: STUDIO_ASSETS.shirtTrousers,
    visible: true,
    order: 6,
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
    order: 7,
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
    order: 8,
  },
  {
    id: 'layer-a-editorial',
    type: 'editorial_banner',
    label: 'Editorial Banner',
    eyebrow: 'ZAVRENO Studio',
    heading: 'Restrained. Architectural. Unhurried.',
    subheading: 'Daily uniform pieces shaped around calm proportion and heavyweight fabric construction.',
    buttonText: 'Explore Studio',
    buttonLink: '/about',
    image: STUDIO_ASSETS.womenEditorial,
    visible: true,
    order: 9,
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
    order: 10,
  },
  {
    id: 'layer-a-footer-banner',
    type: 'full_width_brand_banner',
    label: 'Brand Footer Banner',
    eyebrow: 'Restrained. Architectural. Unhurried.',
    heading: 'ZAVRENO',
    subheading: BRAND_DESCRIPTION,
    buttonText: 'Explore Collections',
    buttonLink: '/collections',
    image: STUDIO_ASSETS.brandBanner,
    visible: true,
    order: 11,
  },
];

const STATIC_FALLBACK_HERO: Banner = {
  id: 'layer-a-static-hero',
  name: 'ZAVRENO Studio Campaign',
  desktopImage: STUDIO_ASSETS.heroCampaign,
  mobileImage: STUDIO_ASSETS.heroCampaign,
  heading: 'New Season, Timeless Form',
  subtitle: 'ZAVRENO STUDIO · CONTEMPORARY APPAREL',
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
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] 
          text-[#000000]">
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
  const brandName = publicBrandName(settings.brandName);
  const normalizeBrandCopy = (text: string) => normalizePublicBrandText(text);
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
  const baseSections =
    customSections ?? (storeSections.length > 0 ? storeSections : STATIC_HOMEPAGE_LAYOUT);
  // Keep one CMS marquee record when available, but pin its public position below the hero.
  const configuredBrandMarquee = baseSections.find((s) => s.type === 'brand_marquee');
  const brandMarqueeSection: HomepageSection = configuredBrandMarquee
    ? { ...configuredBrandMarquee, visible: true }
    : {
        id: 'fallback-brand-marquee',
        type: 'brand_marquee',
        label: 'Brand Marquee',
        visible: true,
        order: 1.5,
      };
  const withoutBrandMarquees = baseSections.filter((s) => s.type !== 'brand_marquee');

  // Ensure the trust strip is always present, even on stores with previously saved CMS homepage sections
  const sourceSections = withoutBrandMarquees.some((s) => s.type === 'trust_benefits')
    ? [...withoutBrandMarquees, brandMarqueeSection]
    : [
        ...withoutBrandMarquees,
        brandMarqueeSection,
        {
          id: 'fallback-trust-benefits',
          type: 'trust_benefits' as const,
          label: 'Trust Benefits',
          visible: true,
          order: 1.5,
        },
      ];

  const orderedByCms = [...sourceSections]
    .filter((s) => s.visible)
    .sort((a, b) => a.order - b.order);
  const orderedSections = [...orderedByCms];
  const marqueeIndex = orderedSections.findIndex((s) => s.type === 'brand_marquee');
  if (marqueeIndex >= 0) {
    const [marquee] = orderedSections.splice(marqueeIndex, 1);
    const heroIndex = orderedSections.findIndex((s) => s.type === 'hero_banner');
    orderedSections.splice(heroIndex >= 0 ? heroIndex + 1 : 0, 0, marquee);
  }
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

          case 'brand_marquee':
            return <BrandMarquee key={section.id} />;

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
              <section key={section.id} className="pt-3 pb-5 sm:pt-4 sm:pb-6 lg:pt-5 lg:pb-7">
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
              <section key={section.id} className="py-5 sm:py-6 lg:py-7">
                <div className="mz-container">
                  <div className="mb-4 flex flex-col gap-3 border-b border-[#E8E3DC] pb-3 sm:mb-5 sm:gap-4 sm:pb-4 lg:flex-row lg:items-end lg:justify-between">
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
              subtitle: 'ZAVRENO STUDIO',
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
  const primaryImage =
    section.image || fabricsBranding.image || STUDIO_ASSETS.womenEditorial;

  const secondaryImage =
    section.secondaryImage || STUDIO_ASSETS.shirtTrousers;

  const eyebrow = section.eyebrow || 'The ZAVRENO Standard';
  const heading = section.heading || 'Designed with restraint. Built to last.';
  const subheading =
    section.subheading || 'A quieter approach to modern clothing.';

  const body =
    section.body ||
    `Every ${brandName} silhouette begins with textile density, clean architectural seams, and a calm neutral palette built to hold its shape season after season.`;

  const ctaText = section.buttonText || 'Our Story';
  const ctaLink = section.buttonLink || '/about';

  const pillars = [
    {
      title: 'Considered fabrics',
      text: 'Premium textiles selected for comfort and structure.',
    },
    {
      title: 'Clean proportion',
      text: 'Refined silhouettes designed for everyday wear.',
    },
    {
      title: 'Built to last',
      text: 'Timeless essentials made to go beyond seasons.',
    },
  ];

  return (
    <section key={section.id} aria-label="Brand story" className="bg-[#F4F2ED]">
      {/* Image | Story | Image */}
      <div className="grid grid-cols-2 lg:min-h-[500px] lg:grid-cols-[1fr_1.15fr_1fr]">
        <div className="relative order-2 aspect-[3/4] overflow-hidden bg-[#E4E1DA] lg:order-1 lg:aspect-auto">
          <BrandImage
            src={primaryImage}
            fallbackSrc={STUDIO_ASSETS.womenEditorial}
            alt={`${brandName} brand story`}
            preset="top"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        </div>

        <div className="order-1 col-span-2 flex flex-col items-center justify-center px-6 py-12 text-center sm:px-12 lg:order-2 lg:col-span-1 lg:px-10 xl:px-16">
          <p className="text-sm font-medium text-[#6B6F5C]">{eyebrow}</p>

          <h2 className="mt-4 max-w-[480px] text-balance font-display text-[clamp(2rem,3.2vw,3rem)] font-medium leading-[1.12] tracking-[-0.03em] text-[#1D1E19]">
            {normalizeBrandCopy(heading)}
          </h2>

          <p className="mt-5 max-w-[420px] text-base leading-7 text-[#2F302A]">
            {normalizeBrandCopy(subheading)}
          </p>

          <p className="mt-3 max-w-[420px] text-sm leading-7 text-[#63645B]">
            {normalizeBrandCopy(body)}
          </p>

          <Link
            to={previewMode ? '#' : getSafeLink(ctaLink)}
            onClick={previewMode ? (event) => event.preventDefault() : undefined}
            className="mt-8 inline-flex h-12 items-center justify-center border border-[#1D1E19] px-10 text-sm font-medium text-[#1D1E19] transition-colors duration-200 hover:bg-[#1D1E19] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D1E19]"
          >
            {ctaText}
          </Link>
        </div>

        <div className="relative order-3 aspect-[3/4] overflow-hidden bg-[#E4E1DA] lg:aspect-auto">
          <BrandImage
            src={secondaryImage}
            fallbackSrc={STUDIO_ASSETS.shirtTrousers}
            alt={`${brandName} clothing detail`}
            preset="top"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        </div>
      </div>

      {/* Pillars */}
      <div className="bg-[#1D1E19]">
        <div className="mz-container grid gap-6 py-8 text-center sm:grid-cols-3 sm:gap-8">
          {pillars.map((pillar) => (
            <div key={pillar.title}>
              <h3 className="font-display text-lg font-medium text-white">
                {pillar.title}
              </h3>
              <p className="mx-auto mt-2 max-w-[300px] text-sm leading-6 text-white/70">
                {pillar.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

   case 'trust_benefits':
            return <TrustBenefits key={section.id} />;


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
  return (
    <section key={section.id} className="w-full bg-white py-6 sm:py-8">
      <div className="mz-container">
        <div className="grid overflow-hidden rounded-2xl bg-[#F4F4F2] md:min-h-[480px] md:grid-cols-2">
          {/* Content */}
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center sm:px-10 lg:px-16">
            <h2 className="max-w-[480px] text-balance font-display text-[clamp(2rem,3.6vw,3.25rem)] font-medium leading-[1.12] tracking-[-0.035em] text-[#171717]">
              {section.heading || 'Made for the everyday'}
            </h2>

            <p className="mt-4 max-w-[400px] text-[15px] leading-7 text-[#5F5F5F]">
              {section.body ||
                'Considered pieces, quality fabrics and timeless silhouettes for your everyday.'}
            </p>

            <Link
              to={previewMode ? '#' : getSafeLink(section.buttonLink ?? '/collections')}
              onClick={previewMode ? (event) => event.preventDefault() : undefined}
              className="mt-7 inline-flex h-[52px] items-center justify-center rounded-full bg-[#171717] px-10 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#3A3A3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#171717]"
            >
              {section.buttonText || 'Explore the collection'}
            </Link>

            <ul className="mt-10 grid w-full max-w-[440px] grid-cols-3 divide-x divide-[#DADAD6] border-t border-[#DADAD6] pt-6">
              {[
                ['COD', 'Cash on delivery'],
                ['3 days', 'Size exchange'],
                ['PKR 250', 'Flat delivery'],
              ].map(([value, label]) => (
                <li key={label} className="px-2">
                  <p className="text-base font-semibold text-[#171717]">{value}</p>
                  <p className="mt-1 text-xs text-[#666666]">{label}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Image */}
          <div className="relative order-first aspect-[4/3] overflow-hidden bg-[#E6E6E3] md:order-last md:aspect-auto">
            <BrandImage
              src={section.image ?? STUDIO_ASSETS.heroCampaign}
              fallbackSrc={STUDIO_ASSETS.heroCampaign}
              alt={normalizeBrandCopy(section.heading || 'ZAVRENO campaign')}
              preset="top"
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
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
              heading: 'ZAVRENO',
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
