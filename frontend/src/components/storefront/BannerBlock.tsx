import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCmsStore } from '../../store/useCmsStore';
import type { Banner } from '../../types';
import {
  cn,
  getImagePositionClass,
  getOverlayClass,
  getSafeLink,
  getTextAlignClasses,
} from '../../utils/format';
import { normalizePublicBrandText, publicBrandName } from '../../utils/brand';

interface BannerBlockProps {
  banner: Banner;
  variant?: 'hero' | 'editorial' | 'brand_footer' | 'page_header';
  previewMode?: boolean;
}

const HEIGHT_CLASSES = {
  hero: 'min-h-[500px] h-[calc(100svh-92px)] max-h-[780px]',
  editorial: 'min-h-[420px] md:min-h-[500px] lg:min-h-[560px]',
  brand_footer: '',
  page_header: 'min-h-[220px] md:min-h-[300px] lg:min-h-[340px]',
};

const BUTTON =
  'group inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-7 text-sm font-semibold transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A58B70]';
const ARROW = 'h-4 w-4 transition-transform duration-200 group-hover:translate-x-1';

function BannerImage({
  banner,
  eager,
  className,
}: {
  banner: Banner;
  eager?: boolean;
  className: string;
}) {
  return (
    <picture className="absolute inset-0 block h-full w-full">
      {banner.mobileImage && <source media="(max-width: 767px)" srcSet={banner.mobileImage} />}
      <img
        src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.brandBanner}
        alt={banner.heading || banner.name}
        loading={eager ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallbackApplied) return;
          img.dataset.fallbackApplied = '1';
          img.src = STUDIO_ASSETS.brandBanner;
        }}
        className={cn('h-full w-full object-cover', className)}
      />
    </picture>
  );
}

export function BannerBlock({
  banner,
  variant = 'editorial',
  previewMode = false,
}: BannerBlockProps) {
  const theme = banner.textTheme ?? 'light';
  const isDarkText = theme === 'dark';
  const align = getTextAlignClasses(banner.textAlignment);
  const brandName = publicBrandName(useCmsStore((s) => s.settings.brandName));
  const isHero = variant === 'hero';
  const Heading = isHero ? 'h1' : 'h2';
  const href = (link?: string) => (previewMode ? '#' : getSafeLink(link));

  if (variant === 'brand_footer') {
    const heading =
      !banner.heading || /^(?:MUZAVE|ZEVRANO|ZAVRÉNO|ZAVRENO)$/i.test(banner.heading.trim())
        ? brandName
        : normalizePublicBrandText(banner.heading);

    return (
      <section className="w-full border-t border-[#E8E3DC] bg-white py-8 text-[#171717] sm:py-14">
        <div className="mz-container grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#F3EFE8] lg:order-2">
            <BannerImage banner={banner} className="object-top" />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C7258]">
              {normalizePublicBrandText(banner.subtitle || 'Restrained. Architectural. Unhurried.')}
            </p>
            <h2 className="mt-3 break-words font-display text-4xl font-semibold tracking-[0.08em] sm:text-5xl">
              {heading}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#77736D] sm:text-base">
              {normalizePublicBrandText(
                banner.description ||
                  'Contemporary silhouettes shaped around clean proportion, dense textiles, and a calm neutral palette.'
              )}
            </p>

            <dl className="mt-6 grid max-w-md grid-cols-2 gap-3">
              {[
                ['Studio Tailored', 'Heavyweight fabrics'],
                ['Nationwide COD', 'Verified dispatch'],
              ].map(([title, text]) => (
                <div key={title} className="rounded-2xl bg-[#F6F2EB] p-4">
                  <dt className="text-sm font-semibold">{title}</dt>
                  <dd className="mt-1 text-xs text-[#77736D]">{text}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {banner.buttonText && (
                <Link to={href(banner.buttonLink)} className={cn(BUTTON, 'border-[#171717] bg-[#171717] text-white hover:bg-[#3A3733]')}>
                  {banner.buttonText}
                  <ArrowRight className={ARROW} />
                </Link>
              )}
              <Link to={href(banner.secondaryButtonLink || '/shop')} className={cn(BUTTON, 'border-[#D9D5CE] hover:bg-[#F6F2EB]')}>
                {banner.secondaryButtonText || 'Shop All Pieces'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        'relative flex w-full flex-col overflow-hidden bg-[#F3EFE8]',
        previewMode ? (isHero ? 'min-h-[360px]' : 'min-h-[280px]') : HEIGHT_CLASSES[variant]
      )}
    >
      <BannerImage banner={banner} eager={isHero} className={getImagePositionClass(banner.imagePosition)} />

      <div className={cn('absolute inset-0', getOverlayClass(banner.overlayStrength, theme))} aria-hidden="true" />
      {/* Keeps text readable on small screens */}
      <div
        className={cn(
          'absolute inset-0 bg-gradient-to-t to-transparent md:hidden',
          isDarkText ? 'from-white/90 via-white/40' : 'from-black/70 via-black/20'
        )}
        aria-hidden="true"
      />

      <div
        className={cn(
          'mz-container relative z-10 flex flex-1 flex-col justify-end py-8 md:justify-center md:py-14',
          align.wrapper
        )}
      >
        <div className={cn('max-w-xl', align.content)}>
          {banner.subtitle && (
            <p
              className={cn(
                'text-xs font-semibold uppercase tracking-[0.18em]',
                isDarkText ? 'text-[#6F5940]' : 'text-white/85'
              )}
            >
              {normalizePublicBrandText(banner.subtitle)}
            </p>
          )}

          {banner.heading && (
            <Heading
              className={cn(
                'mt-3 text-balance font-display font-semibold leading-[1.05] tracking-tight',
                previewMode
                  ? 'text-3xl'
                  : isHero
                    ? 'text-[clamp(2.5rem,6vw,4.75rem)]'
                    : variant === 'page_header'
                      ? 'text-3xl md:text-5xl'
                      : 'text-[clamp(2rem,4vw,3.5rem)]',
                isDarkText ? 'text-[#171717]' : 'text-white'
              )}
            >
              {normalizePublicBrandText(banner.heading)}
            </Heading>
          )}

          {banner.description && (
            <p
              className={cn(
                'mt-4 max-w-md text-sm leading-relaxed md:text-base',
                banner.textAlignment === 'center' && 'mx-auto',
                isDarkText ? 'text-[#2B2B29]' : 'text-white/90'
              )}
            >
              {normalizePublicBrandText(banner.description)}
            </p>
          )}

          {(banner.buttonText || banner.secondaryButtonText) && (
            <div className={cn('mt-7 flex flex-wrap items-center gap-3', align.actions)}>
              {banner.buttonText && (
                <Link
                  to={href(banner.buttonLink)}
                  className={cn(
                    BUTTON,
                    isDarkText
                      ? 'border-[#171717] bg-[#171717] text-white hover:bg-[#3A3733]'
                      : 'border-white bg-white text-[#171717] hover:bg-[#F6F2EB]'
                  )}
                >
                  {banner.buttonText}
                  <ArrowRight className={ARROW} />
                </Link>
              )}
              {banner.secondaryButtonText && (
                <Link
                  to={href(banner.secondaryButtonLink)}
                  className={cn(
                    BUTTON,
                    isDarkText
                      ? 'border-[#171717] bg-white/70 text-[#171717] hover:bg-white'
                      : 'border-white/80 text-white backdrop-blur-sm hover:bg-white hover:text-[#171717]'
                  )}
                >
                  {banner.secondaryButtonText}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}