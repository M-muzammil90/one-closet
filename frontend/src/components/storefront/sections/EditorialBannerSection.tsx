import { STUDIO_ASSETS } from '../../../data/assets';
import type { Banner, HomepageSection } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { BannerSkeleton } from '../../common/Skeletons';
import { BannerBlock } from '../BannerBlock';
import { STATIC_FALLBACK_HERO, resolveSectionBanner } from './homepageDefaults';

interface EditorialBannerSectionProps {
  section: HomepageSection;
  banners: Banner[];
  bannersStatus: ResourceLoadStatus;
  previewMode?: boolean;
}

export function EditorialBannerSection({
  section,
  banners,
  bannersStatus,
  previewMode = false,
}: EditorialBannerSectionProps) {
  const resolved = resolveSectionBanner(section, banners, 'editorial_section');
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
    <section className="py-2 md:py-4">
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
