import { Link } from 'react-router-dom';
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

  const isHero = variant === 'hero';
  const isBrandFooter = variant === 'brand_footer';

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
          src={banner.desktopImage || banner.mobileImage}
          alt={banner.heading || banner.name}
          loading={isHero ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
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
                    'inline-flex h-11 items-center justify-center px-6 text-xs font-medium tracking-wide whitespace-nowrap transition-colors duration-150',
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
                    'inline-flex h-11 items-center justify-center border px-6 text-xs font-medium tracking-wide whitespace-nowrap transition-colors duration-150',
                    isDarkText
                      ? 'border-[#171717] bg-white/70 text-[#171717] hover:bg-[#171717] hover:text-white'
                      : 'border-white/80 text-white hover:bg-white hover:text-[#171717]'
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
