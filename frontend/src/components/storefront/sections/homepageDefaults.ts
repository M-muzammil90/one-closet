import { STUDIO_ASSETS } from '../../../data/assets';
import type { Banner, HomepageSection } from '../../../types';

export const STATIC_HOMEPAGE_LAYOUT: HomepageSection[] = [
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
    subheading:
      'Daily uniform pieces shaped around calm proportion and heavyweight fabric construction.',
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
    eyebrow: 'THE ZEVRANO STANDARD',
    heading: 'Designed around restraint, weight, and everyday clarity',
    body: 'Every ZEVRANO silhouette begins with textile density, clean architectural seams, and a calm neutral palette built to hold its shape season after season.',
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
    subheading:
      'Contemporary silhouettes crafted around clean proportion, dense textiles, and everyday clarity.',
    buttonText: 'Explore Collections',
    buttonLink: '/collections',
    image: STUDIO_ASSETS.brandBanner,
    visible: true,
    order: 10,
  },
];

export const STATIC_FALLBACK_HERO: Banner = {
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

export const STATIC_DEPARTMENT_LINKS = [
  {
    id: 'dept-men',
    title: 'Menswear',
    subtitle: 'Structured silhouettes',
    link: '/men',
    image: STUDIO_ASSETS.menEditorial,
  },
  {
    id: 'dept-women',
    title: 'Womenswear',
    subtitle: 'Tailored layering',
    link: '/women',
    image: STUDIO_ASSETS.womenEditorial,
  },
  {
    id: 'dept-shop',
    title: 'All Pieces',
    subtitle: 'Full catalog',
    link: '/shop',
    image: STUDIO_ASSETS.shirtTrousers,
  },
  {
    id: 'dept-fabrics',
    title: 'Studio Fabrics',
    subtitle: 'Textiles & GSM',
    link: '/fabrics',
    image: STUDIO_ASSETS.hoodieOlive,
  },
];

export function resolveHeroSlides(section: HomepageSection, banners: Banner[]): Banner[] {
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
}

export function resolveSectionBanner(
  section: HomepageSection,
  banners: Banner[],
  fallbackLocation: Banner['location']
): Banner | null {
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
}
