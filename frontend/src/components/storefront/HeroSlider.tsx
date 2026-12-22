import { useCallback, useEffect, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import type { Banner } from '../../types';
import {
  cn,
  getImagePositionClass,
  getOverlayClass,
  getSafeLink,
  getTextAlignClasses,
} from '../../utils/format';

interface HeroSliderProps {
  slides: Banner[];
  previewMode?: boolean;
}

const AUTOPLAY_MS = 5500;

/* One place for the <picture>, so it is not duplicated for linked / unlinked slides */
function SlideImage({
  banner,
  eager,
  posClass,
}: {
  banner: Banner;
  eager: boolean;
  posClass: string;
}) {
  return (
    <picture className="absolute inset-0 block h-full w-full">
      {banner.mobileImage && <source media="(max-width: 767px)" srcSet={banner.mobileImage} />}
      <img
        src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.heroCampaign}
        alt={banner.heading || banner.name}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        fetchPriority={eager ? 'high' : 'low'}
        referrerPolicy="no-referrer"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallbackApplied) return;
          img.dataset.fallbackApplied = '1';
          img.src = STUDIO_ASSETS.heroCampaign;
        }}
        className={cn('h-full w-full object-cover', posClass)}
      />
    </picture>
  );
}

export function HeroSlider({ slides, previewMode = false }: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;

  /* Respect "reduce motion" system setting */
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (activeIndex >= count) setActiveIndex(0);
  }, [count, activeIndex]);

  useEffect(() => {
    if (count <= 1 || paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion, activeIndex]);

  const goPrev = useCallback(() => setActiveIndex((p) => (p - 1 + count) % count), [count]);
  const goNext = useCallback(() => setActiveIndex((p) => (p + 1) % count), [count]);

  if (count === 0) return null;

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) (diff > 0 ? goNext : goPrev)();
    touchStartX.current = null;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured campaign slider"
      className={cn('bg-mz-white', previewMode && 'pb-2')}
    >
      <div className={previewMode ? 'mz-container' : 'w-full'}>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') goPrev();
            if (e.key === 'ArrowRight') goNext();
          }}
          className={cn(
            'relative w-full overflow-hidden bg-mz-black',
            previewMode
              ? 'h-[240px] rounded-xl'
              : 'h-[240px] rounded-none sm:h-[340px] md:h-[400px] lg:h-[460px] xl:h-[520px]'
          )}
        >
          {/* Slides */}
          {slides.map((banner, idx) => {
            const isCurrent = idx === activeIndex;
            const darkText = (banner.textTheme ?? 'light') === 'dark';
            const align = getTextAlignClasses(banner.textAlignment);
            const posClass = getImagePositionClass(banner.imagePosition);
            const overlayClass = getOverlayClass(banner.overlayStrength, banner.textTheme ?? 'light');
            const hasButtons = Boolean(banner.buttonText || banner.secondaryButtonText);
            const hasTextOrCta = Boolean(
              banner.subtitle || banner.heading || banner.description || hasButtons
            );
            const wholeSlideLink = !previewMode && !hasButtons && banner.buttonLink;
            const Heading = idx === 0 ? 'h1' : 'h2';

            return (
              <div
                key={banner.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${count}`}
                aria-hidden={!isCurrent}
                className={cn(
                  'absolute inset-0 transition-opacity duration-700 ease-out',
                  isCurrent ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                )}
              >
                {/* Image (slow zoom on the active slide) */}
                <div
                  className={cn(
                    'absolute inset-0 transition-transform duration-[6000ms] ease-out',
                    isCurrent && !reducedMotion ? 'scale-100' : 'scale-[1.04]'
                  )}
                >
                  {wholeSlideLink ? (
                    <Link
                      to={getSafeLink(banner.buttonLink)}
                      aria-label={banner.heading || banner.name}
                      tabIndex={isCurrent ? 0 : -1}
                      className="absolute inset-0 block h-full w-full"
                    >
                      <SlideImage banner={banner} eager={idx === 0} posClass={posClass} />
                    </Link>
                  ) : (
                    <SlideImage banner={banner} eager={idx === 0} posClass={posClass} />
                  )}
                </div>

                {banner.overlayStrength > 0 && (
                  <div className={cn('pointer-events-none absolute inset-0', overlayClass)} aria-hidden="true" />
                )}

                {/* Readability gradient: bottom on mobile, side on desktop */}
                {hasTextOrCta && (
                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0',
                      darkText
                        ? 'bg-gradient-to-t from-white/90 via-white/40 to-transparent md:bg-gradient-to-r md:from-white/75 md:via-white/25 md:to-transparent'
                        : 'bg-gradient-to-t from-black/70 via-black/25 to-transparent md:bg-gradient-to-r md:from-black/55 md:via-black/15 md:to-transparent'
                    )}
                    aria-hidden="true"
                  />
                )}

                {hasTextOrCta && (
                  <div
                    className={cn(
                      'pointer-events-none relative z-10 flex h-full flex-col justify-end px-5 pb-12 pt-5 sm:px-10 sm:pb-14 md:justify-center md:pb-10 lg:px-16 xl:px-24',
                      align.wrapper
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[90%] transition-all duration-700 ease-out sm:max-w-lg',
                        isCurrent && !reducedMotion
                          ? 'translate-y-0 opacity-100 delay-150'
                          : 'translate-y-3 opacity-0',
                        reducedMotion && 'translate-y-0 opacity-100',
                        align.content
                      )}
                    >
                      {banner.subtitle && (
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'h-px w-6 sm:w-8',
                              darkText ? 'bg-mz-olive-deep' : 'bg-mz-white/80'
                            )}
                            aria-hidden="true"
                          />
                          <p
                            className={cn(
                              'text-[10px] font-medium uppercase tracking-[0.18em] sm:text-[11px]',
                              darkText ? 'text-mz-olive-deep' : 'text-mz-white/90'
                            )}
                          >
                            {banner.subtitle}
                          </p>
                        </div>
                      )}

                      {banner.heading && (
                        <Heading
                          className={cn(
                            'mt-2 font-display font-medium leading-[1.08] tracking-[-0.03em] sm:mt-3',
                            previewMode ? 'text-xl' : 'text-xl sm:text-[clamp(1.75rem,3.2vw,2.9rem)]',
                            darkText ? 'text-mz-black' : 'text-mz-white'
                          )}
                        >
                          {banner.heading}
                        </Heading>
                      )}

                      {banner.description && (
                        <p
                          className={cn(
                            'mt-2 hidden max-w-md text-sm leading-relaxed sm:mt-3 sm:line-clamp-2 sm:block',
                            banner.textAlignment === 'center' && 'mx-auto',
                            darkText ? 'text-mz-muted' : 'text-mz-white/90'
                          )}
                        >
                          {banner.description}
                        </p>
                      )}

                      {hasButtons && (
                        <div
                          className={cn(
                            'pointer-events-auto mt-3.5 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-3',
                            align.actions
                          )}
                        >
                          {banner.buttonText && (
                            <Link
                              to={previewMode ? '#' : getSafeLink(banner.buttonLink)}
                              tabIndex={isCurrent ? 0 : -1}
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-mz-olive-deep px-5 text-[10px] font-semibold uppercase tracking-[0.1em] text-mz-white shadow-sm transition-colors duration-150 hover:bg-mz-olive sm:h-10 sm:px-6 sm:text-[11px]"
                            >
                              {banner.buttonText}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          {banner.secondaryButtonText && (
                            <Link
                              to={previewMode ? '#' : getSafeLink(banner.secondaryButtonLink)}
                              tabIndex={isCurrent ? 0 : -1}
                              className={cn(
                                'inline-flex h-9 items-center justify-center rounded-full border px-5 text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors duration-150 sm:h-10 sm:px-6 sm:text-[11px]',
                                darkText
                                  ? 'border-mz-black/25 bg-mz-white/70 text-mz-black hover:bg-mz-olive-deep hover:text-mz-white'
                                  : 'border-mz-white/70 bg-mz-black/20 text-mz-white hover:bg-mz-white hover:text-mz-black'
                              )}
                            >
                              {banner.secondaryButtonText}
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Controls */}
          {count > 1 && (
            <>
              {/* Side arrows (tablet and up) */}
              {(['prev', 'next'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={dir === 'prev' ? goPrev : goNext}
                  aria-label={dir === 'prev' ? 'Previous slide' : 'Next slide'}
                  className={cn(
                    'absolute top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-mz-white/40 bg-mz-white/80 text-mz-black backdrop-blur-md transition-all duration-150 hover:bg-mz-olive-deep hover:text-mz-white sm:flex',
                    dir === 'prev' ? 'left-3 lg:left-6' : 'right-3 lg:right-6'
                  )}
                >
                  {dir === 'prev' ? (
                    <ChevronLeft className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>
              ))}

              {/* Bottom pill: counter + dots (mobile also gets arrows) */}
              <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border border-mz-white/20 bg-mz-black/35 px-3.5 py-2 backdrop-blur-md sm:bottom-5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous slide"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-mz-white/90 hover:text-mz-white sm:hidden"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                <div role="tablist" aria-label="Choose slide" className="flex items-center gap-1.5">
                  {slides.map((slide, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Slide ${idx + 1}: ${slide.name}`}
                        onClick={() => setActiveIndex(idx)}
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-300',
                          active
                            ? 'w-5 bg-mz-white sm:w-6'
                            : 'w-1.5 bg-mz-white/50 hover:bg-mz-white/85'
                        )}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next slide"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-mz-white/90 hover:text-mz-white sm:hidden"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}