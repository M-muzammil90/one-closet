import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import type { HomepageSection } from '../../types';
import { HeroSkeleton, SectionSkeleton } from '../common/Skeletons';
import BrandMarquee from './BrandMarquee';
import TrustBenefits from './TrustBenefits';
import { BrandStorySection } from './sections/BrandStorySection';
import { CategorySection } from './sections/CategorySection';
import { CollectionsSection } from './sections/CollectionsSection';
import { CustomerReviewsSection } from './sections/CustomerReviewsSection';
import { EditorialBannerSection } from './sections/EditorialBannerSection';
import { FeaturedProductsSection } from './sections/FeaturedProductsSection';
import { FullWidthBrandBannerSection } from './sections/FullWidthBrandBannerSection';
import { HeroSection } from './sections/HeroSection';
import { NewArrivalsSection } from './sections/NewArrivalsSection';
import { PromotionalCampaignSection } from './sections/PromotionalCampaignSection';
import { STATIC_HOMEPAGE_LAYOUT } from './sections/homepageDefaults';

interface HomepageRendererProps {
  sections?: HomepageSection[];
  previewMode?: boolean;
}

export function HomepageRenderer({
  sections: customSections,
  previewMode = false,
}: HomepageRendererProps) {
  const settings = useCmsStore((s) => s.settings);
  const storeSections = useCmsStore((s) => s.homepageSections);
  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const banners = useCmsStore((s) => s.banners);
  const cmsStatus = useCmsStore((s) => s.resourceStatus);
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

  const approvedHomeFabrics = [...fabrics]
    .filter((f) => f.visible && f.approvedForHome)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const sectionsPending =
    !customSections &&
    storeSections.length === 0 &&
    (cmsStatus.homepageSections === 'idle' || cmsStatus.homepageSections === 'loading');

  if (sectionsPending) {
    return (
      <div className="bg-white">
        <HeroSkeleton />
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
    );
  }

  // Layer A fallback: never collapse the storefront homepage when backend/sections are empty or offline
  const baseSections =
    customSections ?? (storeSections.length > 0 ? storeSections : STATIC_HOMEPAGE_LAYOUT);

  const sourceSections = baseSections.some((s) => s.type === 'trust_benefits')
    ? baseSections
    : [
        ...baseSections,
        {
          id: 'fallback-trust-benefits',
          type: 'trust_benefits' as const,
          label: 'Trust Benefits',
          visible: true,
          order: 2,
        },
      ];

  const orderedSections = [...sourceSections]
    .filter((s) => s.visible)
    .sort((a, b) => a.order - b.order);

  const activeProducts = products
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  if (orderedSections.length === 0 && previewMode) {
    return (
      <div className="mz-container py-20 text-center">
        <h2 className="font-display text-2xl font-medium text-[#171717]">
          No visible homepage sections
        </h2>
        <p className="mt-2 text-sm text-[#77736D]">
          Enable or add sections inside the Visual Homepage Builder in the Admin Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white">
      {orderedSections.map((section) => {
        switch (section.type) {
          case 'hero_banner':
            return (
              <HeroSection
                key={section.id}
                section={section}
                banners={banners}
                bannersStatus={cmsStatus.banners}
                previewMode={previewMode}
              />
            );

          case 'brand_marquee':
            return <BrandMarquee key={section.id} />;

          case 'trust_benefits':
            return <TrustBenefits key={section.id} />;

          case 'men_women_split':
            return (
              <CollectionsSection
                key={section.id}
                section={section}
                collections={collections}
                collectionsStatus={catalogStatus.collections}
                onRetry={() => fetchCollections()}
                previewMode={previewMode}
              />
            );

          case 'new_arrivals':
            return (
              <NewArrivalsSection
                key={section.id}
                section={section}
                activeProducts={activeProducts}
                productsStatus={catalogStatus.products}
                onRetry={() => fetchProducts()}
                previewMode={previewMode}
              />
            );

          case 'shop_by_category':
            return (
              <CategorySection
                key={section.id}
                section={section}
                categories={categories}
                activeProducts={activeProducts}
                categoriesStatus={catalogStatus.categories}
                onRetry={() => fetchCategories()}
                previewMode={previewMode}
              />
            );

          case 'featured_products':
            return (
              <FeaturedProductsSection
                key={section.id}
                section={section}
                activeProducts={activeProducts}
                productsStatus={catalogStatus.products}
                onRetry={() => fetchProducts()}
                previewMode={previewMode}
              />
            );

          case 'editorial_banner':
            return (
              <EditorialBannerSection
                key={section.id}
                section={section}
                banners={banners}
                bannersStatus={cmsStatus.banners}
                previewMode={previewMode}
              />
            );

          case 'brand_story':
            return (
              <BrandStorySection
                key={section.id}
                section={section}
                brandName={brandName}
                fabricsBranding={fabricsBranding}
                approvedHomeFabrics={approvedHomeFabrics}
                previewMode={previewMode}
              />
            );

          case 'customer_reviews':
            return (
              <CustomerReviewsSection
                key={section.id}
                section={section}
                brandName={brandName}
                reviews={reviews}
                reviewsStatus={catalogStatus.reviews}
                onRetry={() => fetchReviews()}
                previewMode={previewMode}
              />
            );

          case 'promotional_campaign':
            return (
              <PromotionalCampaignSection
                key={section.id}
                section={section}
                activeProducts={activeProducts}
                settings={settings}
                previewMode={previewMode}
              />
            );

          case 'full_width_brand_banner':
            return (
              <FullWidthBrandBannerSection
                key={section.id}
                section={section}
                banners={banners}
                bannersStatus={cmsStatus.banners}
                previewMode={previewMode}
              />
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
