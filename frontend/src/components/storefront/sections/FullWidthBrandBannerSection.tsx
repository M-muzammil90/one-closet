import { STUDIO_ASSETS } from '../../../data/assets';
import type { Banner, HomepageSection } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { BannerSkeleton } from '../../common/Skeletons';
import { BannerBlock } from '../BannerBlock';
import { STATIC_FALLBACK_HERO, resolveSectionBanner } from './homepageDefaults';

interface FullWidthBrandBannerSectionProps {
  section: HomepageSection;
  banners: Banner[];
  bannersStatus: ResourceLoadStatus;
  previewMode?: boolean;
}

export function FullWidthBrandBannerSection({
  section,
  banners,
  bannersStatus,
  previewMode = false,
}: FullWidthBrandBannerSectionProps) {
  // Strictly a visual branding banner above footer — zero email/newsletter forms
  const resolved = resolveSectionBanner(section, banners, 'above_footer');
  if (
    !resolved &&
    !previewMode &&
    (bannersStatus === 'idle' || bannersStatus === 'loading')
  ) {
    return (
      <div className="mz-container py-6">
        <BannerSkeleton />
      </div>
    );
  }

  const banner = resolved ?? {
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
      banner={banner}
      variant="brand_footer"
      previewMode={previewMode}
    />
  );
}
