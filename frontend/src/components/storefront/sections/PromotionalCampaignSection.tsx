import { Link } from 'react-router-dom';
import { STUDIO_ASSETS } from '../../../data/assets';
import type { HomepageSection, Product, SiteSettings } from '../../../types';
import { getSafeLink } from '../../../utils/format';
import { BrandImage } from '../../common/BrandImage';

interface PromotionalCampaignSectionProps {
  section: HomepageSection;
  activeProducts: Product[];
  settings: SiteSettings;
  previewMode?: boolean;
}

export function PromotionalCampaignSection({
  section,
  settings,
  previewMode = false,
}: PromotionalCampaignSectionProps) {
  const stats = [
    ['COD', 'Cash on delivery'],
    ['3 days', 'Size exchange'],
    settings.freeShippingThreshold > 0
      ? [`PKR ${settings.freeShippingThreshold.toLocaleString()}+`, 'Free shipping']
      : [`PKR ${settings.flatShippingFee || 250}`, 'Flat delivery'],
  ];

  return (
    <section className="mz-section">
      <div className="mz-container">
        <div className="grid overflow-hidden rounded-2xl bg-[#fefefe] lg:min-h-[450px] lg:grid-cols-2">
          {/* Left: text */}
          <div className="flex flex-col items-center justify-center px-5 py-10 text-center sm:px-10">
            <h2 className="max-w-[360px] text-balance font-display text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-[#171717] sm:text-[40px]">
              {section.heading || 'Heavyweight Fleece & Twill'}
            </h2>
            <p className="mt-4 max-w-[380px] text-[15px] leading-7 text-[#5F5F5F]">
              {section.body || 'Interchangeable silhouettes crafted for effortless layering.'}
            </p>
            <Link
              to={previewMode ? '#' : getSafeLink(section.buttonLink || '/collections')}
              className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#171717] px-8 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              {section.buttonText || 'Shop Core Essentials'}
            </Link>

            <ul className="mt-9 grid w-full max-w-[450px] grid-cols-3 border-t border-[#DADAD6] pt-6">
              {stats.map(([value, label], index) => (
                <li key={label} className={index ? 'border-l border-[#DADAD6] px-2' : 'px-2'}>
                  <p className="text-base font-semibold text-[#171717]">{value}</p>
                  <p className="mt-1 text-xs text-[#666666]">{label}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: model image */}
          <div className="relative aspect-[4/5] sm:aspect-[5/4] lg:aspect-auto">
            <BrandImage
              src={section.image || STUDIO_ASSETS.menEditorial}
              fallbackSrc={STUDIO_ASSETS.menEditorial}
              alt={section.heading || 'Campaign visual'}
              preset="top"
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </section>
  );
}