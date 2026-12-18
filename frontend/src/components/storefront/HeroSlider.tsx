import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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

export function HeroSlider({ slides, previewMode = false }: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;

  useEffect(() => {
    if (activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const activeSlide = slides[activeIndex] ?? slides[0];
  const isDarkText = (activeSlide?.textTheme ?? 'light') === 'dark';

  return (
    <section
      aria-label="Featured campaign slider"
      className={cn(
        'bg-white',
        previewMode ? 'px-3 pt-2 pb-2' : 'px-2.5 pt-2.5 pb-1 sm:px-6 lg:px-12 lg:pt-4'
      )}
    >
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={cn(
          'relative mx-auto w-full max-w-[1440px] overflow-hidden rounded-2xl bg-[#ECECE7]',
          previewMode
            ? 'h-[300px]'
            : 'min-h-[410px] h-[420px] sm:min-h-0 sm:h-[420px] md:h-[450px] lg:h-[490px] xl:h-[520px]'
        )}
      >
        {/* Slides */}
        {slides.map((banner, idx) => {
          const isCurrent = idx === activeIndex;
          const theme = banner.textTheme ?? 'light';
          const darkText = theme === 'dark';
          const align = getTextAlignClasses(banner.textAlignment);
          const posClass = getImagePositionClass(banner.imagePosition);
          const overlayClass = getOverlayClass(banner.overlayStrength, theme);
          const hasTextOrCta = Boolean(
            banner.subtitle ||
              banner.heading ||
              banner.description ||
              banner.buttonText ||
              banner.secondaryButtonText
          );

          return (
            <div
              key={banner.id}
              aria-hidden={!isCurrent}
              className={cn(
                'absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]',
                isCurrent
                  ? 'z-10 opacity-100 scale-100 pointer-events-auto'
                  : 'z-0 opacity-0 scale-[1.015] pointer-events-none'
              )}
            >
              {!previewMode &&
              !banner.buttonText &&
              !banner.secondaryButtonText &&
              banner.buttonLink ? (
                <Link
                  to={getSafeLink(banner.buttonLink)}
                  aria-label={banner.heading || banner.name}
                  className="absolute inset-0 block h-full w-full"
                >
                  <picture className="absolute inset-0 block h-full w-full">
                    {banner.mobileImage && (
                      <source media="(max-width: 767px)" srcSet={banner.mobileImage} />
                    )}
                    <img
                      src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.heroCampaign}
                      alt={banner.heading || banner.name}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding={idx === 0 ? 'sync' : 'async'}
                      fetchPriority={idx === 0 ? 'high' : 'low'}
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
                </Link>
              ) : (
                <picture className="absolute inset-0 block h-full w-full">
                  {banner.mobileImage && (
                    <source media="(max-width: 767px)" srcSet={banner.mobileImage} />
                  )}
                  <img
                    src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.heroCampaign}
                    alt={banner.heading || banner.name}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding={idx === 0 ? 'sync' : 'async'}
                    fetchPriority={idx === 0 ? 'high' : 'low'}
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
              )}

              {/* Scrim only when text or overlay > 0 */}
              {banner.overlayStrength > 0 && (
                <div className={cn('absolute inset-0', overlayClass)} aria-hidden="true" />
              )}
              {hasTextOrCta && (
                <div
                  className={cn(
                    'absolute inset-0 md:hidden',
                    darkText
                      ? 'bg-gradient-to-t from-white/90 via-white/45 to-white/10'
                      : 'bg-gradient-to-t from-black/75 via-black/30 to-black/10'
                  )}
                  aria-hidden="true"
                />
              )}

              {hasTextOrCta && (
                <div
                  className={cn(
                    'relative z-10 flex h-full flex-col justify-end px-5 pb-14 pt-8 sm:px-14 md:justify-center md:pb-12 lg:px-20',
                    align.wrapper
                  )}
                >
                  <div className={cn('max-w-lg', align.content)}>
                    {banner.subtitle && (
                      <p
                        className={cn(
                          'text-[11px] font-medium tracking-[0.16em] sm:text-xs',
                          darkText ? 'text-[#343B2E]' : 'text-white/85'
                        )}
                      >
                        {banner.subtitle}
                      </p>
                    )}

                    {banner.heading && (
                      idx === 0 ? (
                        <h1
                          className={cn(
                            'mt-1.5 font-display font-medium leading-[1.08] tracking-[-0.02em] sm:mt-2.5 sm:leading-[1.06]',
                            previewMode
                              ? 'text-2xl'
                              : 'text-[24px] sm:text-[clamp(1.85rem,3.8vw,3.35rem)]',
                            darkText ? 'text-[#171717]' : 'text-white'
                          )}
                        >
                          {banner.heading}
                        </h1>
                      ) : (
                        <h2
                          className={cn(
                            'mt-1.5 font-display font-medium leading-[1.08] tracking-[-0.02em] sm:mt-2.5 sm:leading-[1.06]',
                            previewMode
                              ? 'text-2xl'
                              : 'text-[24px] sm:text-[clamp(1.85rem,3.8vw,3.35rem)]',
                            darkText ? 'text-[#171717]' : 'text-white'
                          )}
                        >
                          {banner.heading}
                        </h2>
                      )
                    )}

                    {banner.description && (
                      <p
                        className={cn(
                          'mt-2 max-w-md text-xs leading-relaxed line-clamp-3 sm:mt-3 sm:line-clamp-none sm:text-sm md:text-[15px]',
                          banner.textAlignment === 'center' && 'mx-auto',
                          darkText ? 'text-[#2B2B29]' : 'text-white/90'
                        )}
                      >
                        {banner.description}
                      </p>
                    )}

                    {(banner.buttonText || banner.secondaryButtonText) && (
                      <div className={cn('mt-4 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-3', align.actions)}>
                        {banner.buttonText && (
                          <Link
                            to={previewMode ? '#' : getSafeLink(banner.buttonLink)}
                            className={cn(
                              'inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-5 text-[11px] font-semibold tracking-wide whitespace-nowrap shadow-sm transition-colors duration-150 sm:h-10 sm:px-6 sm:text-xs',
                              darkText
                                ? 'bg-[#171717] text-white hover:bg-[#343B2E]'
                                : 'bg-[#D8C5A3] text-[#171717] hover:bg-white'
                            )}
                          >
                            {banner.buttonText}
                          </Link>
                        )}
                        {banner.secondaryButtonText && (
                          <Link
                            to={previewMode ? '#' : getSafeLink(banner.secondaryButtonLink)}
                            className={cn(
                              'inline-flex h-9 items-center justify-center rounded-full border px-4 text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors duration-150 sm:h-10 sm:px-5 sm:text-xs',
                              darkText
                                ? 'border-[#171717]/80 bg-white/75 text-[#171717] hover:bg-[#171717] hover:text-white'
                                : 'border-white/80 bg-black/20 text-white hover:bg-white hover:text-[#171717]'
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

        {/* Left / Right Circular Slider Arrows (desktop & tablet; mobile arrows live in bottom pill to avoid covering CTAs) */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className={cn(
                'hidden sm:flex absolute top-1/2 left-5 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full backdrop-blur-md transition-all duration-150',
                isDarkText
                  ? 'bg-black/20 text-white hover:bg-black/45'
                  : 'bg-white/25 text-white hover:bg-white/45'
              )}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className={cn(
                'hidden sm:flex absolute top-1/2 right-5 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full backdrop-blur-md transition-all duration-150',
                isDarkText
                  ? 'bg-black/20 text-white hover:bg-black/45'
                  : 'bg-white/25 text-white hover:bg-white/45'
              )}
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* Bottom Controls Pill (Mobile Prev/Next + Dots) */}
            <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/25 px-2.5 py-1 backdrop-blur-sm sm:bottom-4 sm:px-3 sm:py-1.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="flex h-5 w-5 items-center justify-center rounded-full text-white/90 hover:text-white sm:hidden"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              <div role="tablist" aria-label="Choose slide" className="flex items-center gap-1.5 sm:gap-2">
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
                          ? 'w-5 bg-white sm:w-6'
                          : 'w-1.5 bg-white/55 hover:bg-white/85'
                      )}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="flex h-5 w-5 items-center justify-center rounded-full text-white/90 hover:text-white sm:hidden"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
