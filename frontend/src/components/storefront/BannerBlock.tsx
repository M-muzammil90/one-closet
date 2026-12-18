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

interface BannerBlockProps {
  banner: Banner;
  variant?: 'hero' | 'editorial' | 'brand_footer' | 'page_header';
  previewMode?: boolean;
}

const HEIGHT_CLASSES = {
  hero: 'min-h-[460px] h-[calc(100svh-92px)] max-h-[760px]',
  editorial: 'min-h-[340px] sm:min-h-[400px] md:min-h-[480px] lg:min-h-[540px]',
  brand_footer: 'min-h-[340px] sm:min-h-[440px] md:min-h-[520px] lg:min-h-[600px]',
  page_header: 'min-h-[200px] sm:min-h-[240px] md:min-h-[300px] lg:min-h-[340px]',
};

export function BannerBlock({
  banner,
  variant = 'editorial',
  previewMode = false,
}: BannerBlockProps) {
  const theme = banner.textTheme ?? 'light';
  const isDarkText = theme === 'dark';
  const align = getTextAlignClasses(banner.textAlignment);
  const posClass = getImagePositionClass(banner.imagePosition);
  const overlayClass = getOverlayClass(banner.overlayStrength, theme);

  const brandName = useCmsStore((s) => (s.settings.brandName || 'ZEVRANO').trim());
  const isHero = variant === 'hero';
  const isBrandFooter = variant === 'brand_footer';
  const resolvedBrandHeading =
    !banner.heading || banner.heading.trim().toUpperCase() === 'MUZAVE'
      ? brandName
      : banner.heading;

  if (isBrandFooter) {
    return (
      <section className="bg-white py-10 md:py-14">
        <div className="mz-container">
          <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#262624] bg-[#171717] text-white shadow-[0_24px_48px_-24px_rgba(23,23,23,0.4)] lg:grid-cols-12">
            {/* Editorial Copy Side (never overlaps subjects' faces) */}
            <div className="order-2 flex flex-col justify-between p-6 sm:p-8 lg:order-1 lg:col-span-5 lg:p-11">
              <div>
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#D8C5A3]">
                  {banner.subtitle || 'Restrained. Architectural. Unhurried.'}
                </span>

                <h2 className="mt-5 font-display text-3xl font-semibold tracking-[0.22em] text-white sm:text-4xl lg:text-[42px]">
                  {resolvedBrandHeading}
                </h2>

                <p className="mt-3 max-w-md text-xs leading-relaxed text-white/75 sm:text-sm">
                  {banner.description ||
                    'Contemporary silhouettes shaped around clean proportion, dense textiles, and a calm neutral palette.'}
                </p>
              </div>

              <div className="mt-8 space-y-5 border-t border-white/12 pt-5">
                <div className="grid grid-cols-2 gap-4 text-[11px]">
                  <div>
                    <p className="font-medium text-white">Studio Tailored</p>
                    <p className="mt-0.5 text-white/60">Heavyweight fabrics</p>
                  </div>
                  <div>
                    <p className="font-medium text-white">Nationwide COD</p>
                    <p className="mt-0.5 text-white/60">Verified dispatch</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {banner.buttonText && (
                    <Link
                      to={previewMode ? '#' : getSafeLink(banner.buttonLink)}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[#D8C5A3] px-6 text-xs font-semibold tracking-wide text-[#171717] transition-colors hover:bg-white"
                    >
                      <span>{banner.buttonText}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <Link
                    to={previewMode ? '#' : getSafeLink(banner.secondaryButtonLink || '/shop')}
                    className="inline-flex h-11 items-center rounded-full border border-white/25 px-5 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white hover:text-[#171717]"
                  >
                    {banner.secondaryButtonText || 'Shop All Pieces'}
                  </Link>
                </div>
              </div>
            </div>

            {/* Clean Unobstructed Campaign Photography */}
            <div className="relative order-1 min-h-[240px] overflow-hidden bg-[#242422] sm:min-h-[320px] lg:order-2 lg:col-span-7 lg:min-h-[410px]">
              <picture className="absolute inset-0 block h-full w-full">
                {banner.mobileImage && (
                  <source media="(max-width: 767px)" srcSet={banner.mobileImage} />
                )}
                <img
                  src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.brandBanner}
                  alt={banner.heading || banner.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = '1';
                    img.src = STUDIO_ASSETS.brandBanner;
                  }}
                  className="h-full w-full object-cover object-top"
                />
              </picture>
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171717] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#171717] lg:via-[#171717]/20 lg:to-transparent"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        'relative w-full overflow-hidden bg-[#ECECE7]',
        previewMode
          ? isHero
            ? 'min-h-[360px]'
            : isBrandFooter
            ? 'min-h-[320px]'
            : 'min-h-[280px]'
          : HEIGHT_CLASSES[variant]
      )}
    >
      {/* Desktop & mobile responsive photography */}
      <picture className="absolute inset-0 block h-full w-full">
        {banner.mobileImage && (
          <source media="(max-width: 767px)" srcSet={banner.mobileImage} />
        )}
        <img
          src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.brandBanner}
          alt={banner.heading || banner.name}
          loading={isHero ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackApplied) return;
            img.dataset.fallbackApplied = '1';
            img.src = STUDIO_ASSETS.brandBanner;
          }}
          className={cn(
            'h-full w-full object-cover',
            posClass
          )}
        />
      </picture>

      {/* Measured contrast scrim */}
      <div className={cn('absolute inset-0', overlayClass)} aria-hidden="true" />
      {/* Extra soft bottom legibility scrim on mobile for hero dark-text banners */}
      {isDarkText && (
        <div
          className="absolute inset-0 bg-gradient-to-t from-white/85 via-white/30 to-transparent md:hidden"
          aria-hidden="true"
        />
      )}

      {/* Content */}
      <div
        className={cn(
          'mz-container relative z-10 flex h-full flex-col py-10 md:py-14 lg:py-16',
          isBrandFooter ? 'justify-center' : 'justify-end md:justify-center',
          align.wrapper
        )}
      >
        <div className={cn('max-w-xl', isBrandFooter && 'max-w-2xl', align.content)}>
          {banner.subtitle && (
            <p
              className={cn(
                'text-xs font-medium tracking-[0.14em]',
                isDarkText ? 'text-[#343B2E]' : 'text-white/85'
              )}
            >
              {banner.subtitle}
            </p>
          )}

          {banner.heading && (
            isHero ? (
              <h1
                className={cn(
                  'mt-3 font-display font-medium leading-[1.06] tracking-[-0.02em]',
                  previewMode
                    ? 'text-3xl'
                    : 'text-[clamp(2.25rem,4.4vw,3.75rem)]',
                  isDarkText ? 'text-[#171717]' : 'text-white'
                )}
              >
                {banner.heading}
              </h1>
            ) : (
              <h2
                className={cn(
                  'mt-2.5 font-display font-medium leading-[1.08]',
                  isBrandFooter
                    ? previewMode
                      ? 'text-3xl tracking-[0.14em] sm:text-4xl sm:tracking-[0.22em]'
                      : 'text-[clamp(1.75rem,5.5vw,4.5rem)] tracking-[0.12em] sm:tracking-[0.22em]'
                    : variant === 'page_header'
                    ? 'text-2xl sm:text-3xl md:text-4xl tracking-[-0.02em]'
                    : 'text-2xl sm:text-3xl md:text-[clamp(2rem,3.6vw,3.25rem)] tracking-[-0.02em]',
                  isDarkText ? 'text-[#171717]' : 'text-white'
                )}
              >
                {banner.heading}
              </h2>
            )
          )}

          {banner.description && (
            <p
              className={cn(
                'mt-3.5 text-sm leading-relaxed md:text-[15px]',
                banner.textAlignment === 'center' && 'mx-auto',
                'max-w-md',
                isDarkText ? 'text-[#2B2B29]' : 'text-white/90'
              )}
            >
              {banner.description}
            </p>
          )}

          {(banner.buttonText || banner.secondaryButtonText) && (
            <div className={cn('mt-6 flex flex-wrap items-center gap-3', align.actions)}>
              {banner.buttonText && (
                <Link
                  to={previewMode ? '#' : getSafeLink(banner.buttonLink)}
                  className={cn(
                    'inline-flex h-11 items-center justify-center rounded-full px-6 text-xs font-medium tracking-wide whitespace-nowrap shadow-xs transition-colors duration-150',
                    isDarkText
                      ? 'bg-[#171717] text-white hover:bg-[#343B2E]'
                      : 'bg-white text-[#171717] hover:bg-[#F5F5F2]'
                  )}
                >
                  {banner.buttonText}
                </Link>
              )}
              {banner.secondaryButtonText && (
                <Link
                  to={previewMode ? '#' : getSafeLink(banner.secondaryButtonLink)}
                  className={cn(
                    'inline-flex h-11 items-center justify-center rounded-full border px-6 text-xs font-medium tracking-wide whitespace-nowrap transition-colors duration-150',
                    isDarkText
                      ? 'border-[#171717] bg-white/75 text-[#171717] hover:bg-[#171717] hover:text-white'
                      : 'border-white/80 bg-black/20 text-white backdrop-blur-sm hover:bg-white hover:text-[#171717]'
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
