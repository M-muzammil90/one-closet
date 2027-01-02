import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../../data/assets';
import type { Fabric, FabricsBranding, HomepageSection } from '../../../types';
import { getSafeLink } from '../../../utils/format';
import { BrandImage } from '../../common/BrandImage';

interface BrandStorySectionProps {
  section: HomepageSection;
  brandName: string;
  fabricsBranding: FabricsBranding;
  approvedHomeFabrics: Fabric[];
  previewMode?: boolean;
}

export function BrandStorySection({
  section,
  brandName,
  fabricsBranding,
  approvedHomeFabrics,
  previewMode = false,
}: BrandStorySectionProps) {
  const normalizeBrandCopy = (text: string) => text.replace(/\bMUZAVE\b/gi, brandName);

  const mainImage = section.image || fabricsBranding.image || STUDIO_ASSETS.womenEditorial;
  const sideImage =
    section.secondaryImage || approvedHomeFabrics[0]?.image || STUDIO_ASSETS.shirtTrousers;

  const eyebrow = normalizeBrandCopy(
    section.eyebrow || fabricsBranding.eyebrow || `The ${brandName} Standard`
  );
  const heading = section.heading || fabricsBranding.heading || 'Less, but better. Always.';
  const body = normalizeBrandCopy(
    section.body ||
      fabricsBranding.body ||
      `Every ${brandName} piece is designed around considered details, refined proportions and everyday comfort.`
  );
  const ctaText = section.buttonText || fabricsBranding.ctaText || 'Shop Now';
  const ctaLink = section.buttonLink || fabricsBranding.ctaLink || '/shop';

  return (
    <section className="w-full bg-mz-white py-8 lg:py-10">
      <div className="mz-container">
        <div className="grid grid-cols-1 items-center gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12">
          {/* Left: text */}
        <div>
  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-black">
    {eyebrow}
  </p>

  <h2 className="mt-6 max-w-[560px] font-display text-[42px] font-medium leading-[1.03] tracking-[-0.035em] text-mz-black sm:text-[60px] lg:text-[clamp(48px,4.8vw,80px)]">
    {heading}
  </h2>

  <p className="mt-6 text-[16px] leading-6 text-black">
    A thoughtful approach to modern essentials.
  </p>

  <p className="mt-5 max-w-[570px] text-[14px] leading-6 text-mz-muted">
    {body}
  </p>

  <Link
    to={previewMode ? '#' : getSafeLink(ctaLink)}
    className="mt-9 inline-flex min-h-12 items-center gap-6 rounded-full bg-mz-black px-7 text-[11px] font-semibold uppercase tracking-[0.14em] text-mz-white transition-opacity hover:opacity-85"
  >
    {ctaText}
    <ArrowRight aria-hidden="true" className="h-4 w-4" />
  </Link>
</div>

          {/* Right: do images, doosri thori neeche */}
          <div className="grid grid-cols-[465fr_396fr] items-start gap-3 sm:gap-6">
            <div className="relative aspect-[465/660] overflow-hidden rounded-[28px] bg-mz-grey">
              <BrandImage
                src={mainImage}
                fallbackSrc={STUDIO_ASSETS.womenEditorial}
                alt={`${brandName} collection`}
                preset="center"
                fit="cover"
              />
            </div>
            <div className="relative mt-[22%] aspect-[396/570] overflow-hidden rounded-[28px] bg-mz-grey">
              <BrandImage
                src={sideImage}
                fallbackSrc={STUDIO_ASSETS.shirtTrousers}
                alt={`${brandName} essentials`}
                preset="top"
                fit="cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}