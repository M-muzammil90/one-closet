
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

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
      {banner.mobileImage && (
        <source
          media="(max-width: 767px)"
          srcSet={banner.mobileImage}
        />
      )}

      <img
        src={
          banner.desktopImage ||
          banner.mobileImage ||
          STUDIO_ASSETS.heroCampaign
        }
        alt={banner.heading || banner.name}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={(e) => {
          const img = e.currentTarget;

          if (img.dataset.fallbackApplied) return;

          img.dataset.fallbackApplied = '1';
          img.src = STUDIO_ASSETS.heroCampaign;
        }}
        className={cn(
          'h-full w-full object-cover',
          posClass
        )}
      />
    </picture>
  );
}

export function HeroSlider({
  slides,
  previewMode = false,
}: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const touchStartX = useRef<number | null>(null);

  const count = slides.length;

  useEffect(() => {
    const mq = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    const updateMotion = () => setReducedMotion(mq.matches);

    updateMotion();
    mq.addEventListener('change', updateMotion);

    return () => mq.removeEventListener('change', updateMotion);
  }, []);

  useEffect(() => {
    if (activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [activeIndex, count]);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  useEffect(() => {
    if (count <= 1 || paused || reducedMotion) return;

    const timer = window.setInterval(goNext, AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion, goNext]);

  if (!count) return null;

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || count <= 1) return;

    const endX =
      e.changedTouches[0]?.clientX ?? touchStartX.current;

    const difference = touchStartX.current - endX;

    if (Math.abs(difference) > 45) {
      difference > 0 ? goNext() : goPrev();
    }

    touchStartX.current = null;
  };

  return (
    <section
      aria-label="Featured collections"
      aria-roledescription="carousel"
      className={cn(
        'bg-white',
        previewMode && 'pb-3'
      )}
    >
      <div className={previewMode ? 'mz-container' : 'w-full'}>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setPaused(false);
            }
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') goPrev();
            if (e.key === 'ArrowRight') goNext();
          }}
          tabIndex={0}
          className={cn(
            'group relative isolate w-full overflow-hidden bg-[#171717] outline-none',
            previewMode
              ? 'h-[190px] rounded-xl sm:h-[260px]'
              : 'h-[190px] sm:h-[260px] md:h-[320px] lg:h-[360px] xl:h-[500px]'
          )}
        >
          {slides.map((banner, idx) => {
            const active = idx === activeIndex;
            const darkText = (banner.textTheme ?? 'light') === 'dark';

            const align = getTextAlignClasses(
              banner.textAlignment
            );

            const posClass = getImagePositionClass(
              banner.imagePosition
            );

            const overlayClass = getOverlayClass(
              banner.overlayStrength,
              banner.textTheme ?? 'light'
            );

            const hasButtons = Boolean(
              banner.buttonText || banner.secondaryButtonText
            );

            const hasContent = Boolean(
              banner.subtitle ||
              banner.heading ||
              banner.description ||
              hasButtons
            );

            const wholeSlideLink =
              !previewMode && !hasButtons && banner.buttonLink;

            const Heading = idx === 0 ? 'h1' : 'h2';

            return (
              <div
                key={banner.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${count}`}
                aria-hidden={!active}
                className={cn(
                  'absolute inset-0 transition-opacity duration-700',
                  active
                    ? 'z-10 opacity-100'
                    : 'pointer-events-none z-0 opacity-0'
                )}
              >
                <div
                  className={cn(
                    'absolute inset-0',
                    !reducedMotion &&
                      'transition-transform duration-[6000ms] ease-out',
                    active ? 'scale-100' : 'scale-[1.02]'
                  )}
                >
                  {wholeSlideLink ? (
                    <Link
                      to={getSafeLink(banner.buttonLink)}
                      tabIndex={active ? 0 : -1}
                      aria-label={banner.heading || banner.name}
                      className="absolute inset-0"
                    >
                      <SlideImage
                        banner={banner}
                        eager={idx === 0}
                        posClass={posClass}
                      />
                    </Link>
                  ) : (
                    <SlideImage
                      banner={banner}
                      eager={idx === 0}
                      posClass={posClass}
                    />
                  )}
                </div>

                {banner.overlayStrength > 0 && (
                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0',
                      overlayClass
                    )}
                  />
                )}

                {hasContent && (
                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0',
                      darkText
                        ? 'bg-gradient-to-t from-white/80 via-white/15 to-transparent md:bg-gradient-to-r md:from-white/75 md:via-white/20 md:to-transparent'
                        : 'bg-gradient-to-t from-black/70 via-black/20 to-transparent md:bg-gradient-to-r md:from-black/60 md:via-black/15 md:to-transparent'
                    )}
                  />
                )}

                {hasContent && (
                  <div
                    className={cn(
                      'pointer-events-none relative z-10 flex h-full flex-col justify-center px-7 py-5 sm:px-12 md:px-16 lg:px-20',
                      align.wrapper
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[85%] transition-all duration-700 sm:max-w-lg',
                        active
                          ? 'translate-y-0 opacity-100'
                          : 'translate-y-2 opacity-0',
                        align.content
                      )}
                    >
                      {banner.subtitle && (
                        <div className="mb-2 flex items-center gap-2.5">
                          <span
                            className={cn(
                              'h-px w-6',
                              darkText
                                ? 'bg-[#171717]'
                                : 'bg-white'
                            )}
                          />

                          <p
                            className={cn(
                              'text-[9px] font-semibold uppercase tracking-[0.22em] sm:text-[10px]',
                              darkText
                                ? 'text-[#171717]'
                                : 'text-white'
                            )}
                          >
                            {banner.subtitle}
                          </p>
                        </div>
                      )}

                      {banner.heading && (
                        <Heading
                          className={cn(
                            'font-display text-2xl font-medium leading-[1.08] tracking-tight sm:text-3xl md:text-4xl lg:text-[42px]',
                            darkText
                              ? 'text-[#171717]'
                              : 'text-white'
                          )}
                        >
                          {banner.heading}
                        </Heading>
                      )}

                      {banner.description && (
                        <p
                          className={cn(
                            'mt-2 hidden max-w-md text-xs leading-relaxed sm:block sm:text-sm',
                            banner.textAlignment === 'center' &&
                              'mx-auto',
                            darkText
                              ? 'text-[#555]'
                              : 'text-white/90'
                          )}
                        >
                          {banner.description}
                        </p>
                      )}

                      {hasButtons && (
                        <div
                          className={cn(
                            'pointer-events-auto mt-4 flex flex-wrap gap-2.5 sm:mt-5',
                            align.actions
                          )}
                        >
                          {banner.buttonText && (
                            <Link
                              to={
                                previewMode
                                  ? '#'
                                  : getSafeLink(banner.buttonLink)
                              }
                              tabIndex={active ? 0 : -1}
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-[10px] font-semibold uppercase tracking-wider text-white transition hover:bg-[#51483F] sm:h-10 sm:px-6"
                            >
                              {banner.buttonText}
                              <ArrowRight size={14} />
                            </Link>
                          )}

                          {banner.secondaryButtonText && (
                            <Link
                              to={
                                previewMode
                                  ? '#'
                                  : getSafeLink(
                                      banner.secondaryButtonLink
                                    )
                              }
                              tabIndex={active ? 0 : -1}
                              className={cn(
                                'inline-flex h-9 items-center justify-center rounded-full border px-5 text-[10px] font-semibold uppercase tracking-wider transition sm:h-10 sm:px-6',
                                darkText
                                  ? 'border-[#171717]/40 text-[#171717] hover:bg-[#171717] hover:text-white'
                                  : 'border-white/70 text-white hover:bg-white hover:text-[#171717]'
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

          {/* Navigation arrows */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-white/90 text-[#171717] shadow-md backdrop-blur-sm transition hover:scale-105 hover:bg-[#171717] hover:text-white sm:left-5 sm:h-10 sm:w-10"
              >
                <ChevronLeft
                  size={19}
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-white/90 text-[#171717] shadow-md backdrop-blur-sm transition hover:scale-105 hover:bg-[#171717] hover:text-white sm:right-5 sm:h-10 sm:w-10"
              >
                <ChevronRight
                  size={19}
                  strokeWidth={2}
                />
              </button>

              {/* Slide indicators */}
              <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-black/35 px-3 py-2 backdrop-blur-md sm:bottom-4">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    aria-current={idx === activeIndex ? 'true' : undefined}
                    onClick={() => setActiveIndex(idx)}
                    className={cn(
                      'h-1.5 rounded-full transition-all duration-300',
                      idx === activeIndex
                        ? 'w-6 bg-white'
                        : 'w-1.5 bg-white/50 hover:bg-white'
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
