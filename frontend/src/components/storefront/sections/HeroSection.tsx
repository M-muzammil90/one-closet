import type { Banner, HomepageSection } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { HeroSkeleton } from '../../common/Skeletons';
import { HeroSlider } from '../HeroSlider';
import { STATIC_FALLBACK_HERO, resolveHeroSlides } from './homepageDefaults';

interface HeroSectionProps {
  section: HomepageSection;
  banners: Banner[];
  bannersStatus: ResourceLoadStatus;
  previewMode?: boolean;
}

export function HeroSection({
  section,
  banners,
  bannersStatus,
  previewMode = false,
}: HeroSectionProps) {
  const slides = resolveHeroSlides(section, banners);
  if (
    slides.length === 0 &&
    !previewMode &&
    (bannersStatus === 'idle' || bannersStatus === 'loading')
  ) {
    return <HeroSkeleton />;
  }

  return (
    <HeroSlider
      slides={slides.length > 0 ? slides : [STATIC_FALLBACK_HERO]}
      previewMode={previewMode}
    />
  );
}
