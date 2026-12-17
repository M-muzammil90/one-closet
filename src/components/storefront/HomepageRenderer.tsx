import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import type { Banner, HomepageSection } from '../../types';
import { getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { BannerBlock } from './BannerBlock';
import { CollectionSlider } from './CollectionSlider';
import { HeroSlider } from './HeroSlider';
import { ProductCard } from './ProductCard';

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
    <div className="mb-6 flex flex-col gap-3 border-b border-[#E8E8E5] pb-4 sm:flex-row sm:items-end sm:justify-between md:mb-7">
      <div className="max-w-xl">
        {eyebrow && (
          <p className="text-xs font-medium tracking-[0.12em] text-[#626B55]">{eyebrow}</p>
        )}
        {heading && (
          <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-[28px]">
            {heading}
          </h2>
        )}
        {subheading && (
          <p className="mt-1 text-sm text-[#666663]">{subheading}</p>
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
  const storeSections = useCmsStore((s) => s.homepageSections);
  const banners = useCmsStore((s) => s.banners);
  const fabrics = useCmsStore((s) => s.fabrics);
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);

  const approvedHomeFabrics = [...fabrics]
    .filter((f) => f.visible && f.approvedForHome)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const orderedSections = [...(customSections ?? storeSections)]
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

    return [];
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

  if (orderedSections.length === 0) {
    return (
      <div className="mz-container py-20 text-center">
        <h2 className="font-display text-2xl font-medium text-[#171717]">
          No visible homepage sections
        </h2>
        <p className="mt-2 text-sm text-[#666663]">
          Enable or add sections inside the Visual Homepage Builder in the Admin Dashboard.
        </p>
        {!previewMode && (
          <Link
            to="/admin/homepage-builder"
            className="mt-6 inline-flex h-10 items-center bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            Open Homepage Builder
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white">
      {orderedSections.map((section) => {
        switch (section.type) {
          case 'hero_banner': {
            const slides = resolveHeroSlides(section);
            if (slides.length === 0) return null;
            return (
              <HeroSlider
                key={section.id}
                slides={slides}
                previewMode={previewMode}
              />
            );
          }

          case 'men_women_split': {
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

          case 'new_arrivals': {
            const limit = section.maxItems ?? 4;
            const list =
              section.productIds && section.productIds.length > 0
                ? section.productIds
                    .map((id) => activeProducts.find((p) => p.id === id))
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                    .slice(0, limit)
                : activeProducts.filter((p) => p.newArrival).slice(0, limit);
            if (list.length === 0) return null;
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
                  <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-6">
                    {list.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        previewMode={previewMode}
                      />
                    ))}
                  </div>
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
            if (visibleCats.length === 0) return null;
            return (
              <section key={section.id} className="mz-section border-y border-[#E8E8E5] bg-[#F5F5F2]/65">
                <div className="mz-container">
                  <SectionHeader
                    eyebrow={section.eyebrow}
                    heading={section.heading ?? 'Shop by Category'}
                    subheading={section.subheading}
                    buttonText={section.buttonText ?? 'Browse all'}
                    buttonLink={section.buttonLink ?? '/shop'}
                    previewMode={previewMode}
                  />
                  <div className="grid grid-cols-2 gap-3 sm:gap-3.5 md:grid-cols-4 lg:gap-4">
                    {visibleCats.map((cat) => {
                      const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
                      return (
                        <Link
                          key={cat.id}
                          to={previewMode ? '#' : `/category/${cat.slug}`}
                          className="group block overflow-hidden rounded-xl border border-[#E8E8E5] bg-white transition-colors hover:border-[#171717]"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-[#ECECE7]">
                            <BrandImage
                              src={cat.image}
                              alt={cat.name}
                              preset={cat.imagePreset ?? 'center'}
                              className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-sm font-medium text-[#171717]">
                                {cat.name}
                              </h3>
                              <p className="text-[11px] text-[#666663] tabular-nums">
                                {count} {count === 1 ? 'piece' : 'pieces'}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 text-[#666663] transition-transform duration-150 group-hover:translate-x-1 group-hover:text-[#171717]" />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          }

          case 'featured_products': {
            const limit = section.maxItems ?? 4;
            const list =
              section.productIds && section.productIds.length > 0
                ? section.productIds
                    .map((id) => activeProducts.find((p) => p.id === id))
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                    .slice(0, limit)
                : activeProducts.filter((p) => p.featured).slice(0, limit);
            if (list.length === 0) return null;
            return (
              <section key={section.id} className="mz-section">
                <div className="mz-container">
                  <SectionHeader
                    eyebrow={section.eyebrow}
                    heading={section.heading ?? 'Featured Collection'}
                    subheading={section.subheading}
                    buttonText={section.buttonText ?? 'Shop featured'}
                    buttonLink={section.buttonLink ?? '/shop?sort=featured'}
                    previewMode={previewMode}
                  />
                  <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-6">
                    {list.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        previewMode={previewMode}
                      />
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          case 'editorial_banner': {
            const banner = resolveBanner(section, 'editorial_section');
            if (!banner) return null;
            return (
              <section key={section.id} className="py-2 md:py-4">
                <div className="mz-container">
                  <div className="overflow-hidden rounded-xl">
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
                    link: '/fabrics#fabric-catalog',
                  }))
                : [
                    {
                      id: 'default-1',
                      image: section.image ?? STUDIO_ASSETS.womenEditorial,
                      preset: 'top' as const,
                      title: 'MUZAVE Tailoring Study',
                      subtitle: 'Brand Identity',
                      link: section.buttonLink ?? '/about',
                    },
                    {
                      id: 'default-2',
                      image: section.secondaryImage ?? STUDIO_ASSETS.shirtTrousers,
                      preset: 'top' as const,
                      title: 'MUZAVE Layering Silhouette',
                      subtitle: 'Studio Form',
                      link: section.buttonLink ?? '/about',
                    },
                  ];

            return (
              <section key={section.id} className="mz-section">
                <div className="mz-container">
                  <div className="grid grid-cols-1 items-center gap-6 border border-[#E8E8E5] bg-[#F5F5F2]/45 p-5 sm:gap-8 sm:p-6 md:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
                    <div className="lg:col-span-5">
                      {section.eyebrow && (
                        <p className="text-xs font-medium tracking-[0.12em] text-[#626B55]">
                          {section.eyebrow}
                        </p>
                      )}
                      <h2 className="mt-2 font-display text-2xl font-medium leading-tight tracking-[-0.015em] text-[#171717] md:text-3xl lg:text-[34px]">
                        {section.heading ??
                          'Designed around restraint, weight, and everyday clarity'}
                      </h2>
                      <p className="mt-4 text-sm leading-relaxed text-[#444441] md:text-[15px]">
                        {section.body}
                      </p>
                      <div className="mt-6 grid grid-cols-1 gap-3 border-y border-[#E8E8E5] py-4 sm:grid-cols-3 sm:gap-4">
                        <div>
                          <p className="font-display text-sm font-medium text-[#171717]">
                            Proportion
                          </p>
                          <p className="mt-0.5 text-xs text-[#666663]">Balanced modern blocks</p>
                        </div>
                        <div>
                          <p className="font-display text-sm font-medium text-[#171717]">
                            Material
                          </p>
                          <p className="mt-0.5 text-xs text-[#666663]">Dense cotton &amp; twill</p>
                        </div>
                        <div>
                          <p className="font-display text-sm font-medium text-[#171717]">
                            Palette
                          </p>
                          <p className="mt-0.5 text-xs text-[#666663]">Calm tonal cohesion</p>
                        </div>
                      </div>
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        {section.buttonText && (
                          <Link
                            to={previewMode ? '#' : getSafeLink(section.buttonLink)}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
                          >
                            {section.buttonText}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        {approvedHomeFabrics.length > 0 && (
                          <Link
                            to={previewMode ? '#' : '/fabrics'}
                            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#D4D6CE] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
                          >
                            Explore Fabrics
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:col-span-7">
                      {brandingCards.map((item) => (
                        <Link
                          key={item.id}
                          to={previewMode ? '#' : item.link}
                          className="group relative aspect-[3/4] overflow-hidden rounded-lg bg-[#ECECE7]"
                        >
                          <BrandImage
                            src={item.image}
                            alt={item.title}
                            preset={item.preset}
                            className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                          />
                          {approvedHomeFabrics.length > 0 && (
                            <>
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                                <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-white/80">
                                  {item.subtitle}
                                </p>
                                <p className="mt-0.5 truncate text-xs font-medium">
                                  {item.title}
                                </p>
                              </div>
                            </>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          case 'promotional_campaign': {
            return (
              <section key={section.id} className="pb-10 md:pb-12 lg:pb-14">
                <div className="mz-container">
                  <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-[#E8E8E5] bg-[#171717] text-white lg:grid-cols-12">
                    <div className="aspect-[4/3] overflow-hidden bg-[#262624] lg:col-span-7 lg:aspect-auto lg:min-h-[400px]">
                      <BrandImage
                        src={section.image ?? STUDIO_ASSETS.hoodieOlive}
                        alt={section.heading ?? 'Campaign visual'}
                        preset="top"
                      />
                    </div>
                    <div className="flex flex-col justify-center p-5 sm:p-6 md:p-10 lg:col-span-5 lg:p-12">
                      {section.eyebrow && (
                        <p className="text-xs font-medium tracking-[0.14em] text-[#A8B499]">
                          {section.eyebrow}
                        </p>
                      )}
                      <h2 className="mt-2 font-display text-2xl font-medium leading-tight tracking-[-0.015em] text-white md:text-3xl">
                        {section.heading ?? 'Core Essentials'}
                      </h2>
                      {section.body && (
                        <p className="mt-3 text-sm leading-relaxed text-white/80">
                          {section.body}
                        </p>
                      )}
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        {section.buttonText && (
                          <Link
                            to={previewMode ? '#' : getSafeLink(section.buttonLink)}
                            className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-xs font-medium text-[#171717] transition-colors hover:bg-[#ECECE7]"
                          >
                            {section.buttonText}
                          </Link>
                        )}
                        {section.secondaryButtonText && (
                          <Link
                            to={previewMode ? '#' : getSafeLink(section.secondaryButtonLink)}
                            className="inline-flex h-11 items-center justify-center rounded-full border border-white/45 px-5 text-xs font-medium text-white transition-colors hover:bg-white hover:text-[#171717]"
                          >
                            {section.secondaryButtonText}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          case 'full_width_brand_banner': {
            // Strictly a visual branding banner above footer — zero email/newsletter forms
            const banner = resolveBanner(section, 'above_footer');
            if (!banner) return null;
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
