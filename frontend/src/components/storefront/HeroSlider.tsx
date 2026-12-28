import { useCallback, useEffect, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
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

const AUTOPLAY_MS = 5500;

const arrowClass =
  'absolute top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#171717] opacity-0 transition hover:bg-[#171717] hover:text-white focus-visible:opacity-100 group-hover:opacity-100 md:flex';

const buttonClass =
  'inline-flex h-9 items-center justify-center rounded-full px-5 text-xs font-semibold transition-colors sm:h-11 sm:px-7 sm:text-sm';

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
        <source media="(max-width: 767px)" srcSet={banner.mobileImage} />
      )}
      <img
        src={banner.desktopImage || banner.mobileImage || STUDIO_ASSETS.heroCampaign}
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

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(mq.matches);
    updateMotion();
    mq.addEventListener('change', updateMotion);
    return () => mq.removeEventListener('change', updateMotion);
  }, []);

  useEffect(() => {
    if (activeIndex >= count) setActiveIndex(0);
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
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const difference = touchStartX.current - endX;
    if (Math.abs(difference) > 45) {
      if (difference > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <section
      aria-label="Featured collections"
      aria-roledescription="carousel"
      className={cn('bg-white', previewMode && 'pb-3')}
    >
      <div className={previewMode ? 'mz-container' : 'w-full'}>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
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
  ? 'h-[240px] rounded-xl sm:h-[260px]'
  : 'h-[300px] sm:h-[300px] md:h-[320px] lg:h-[360px] xl:h-[500px]'

          )}
        >
          {slides.map((banner, idx) => {
            const active = idx === activeIndex;
            const darkText = (banner.textTheme ?? 'light') === 'dark';
            const align = getTextAlignClasses(banner.textAlignment);
            const posClass = getImagePositionClass(banner.imagePosition);
            const centered = banner.textAlignment === 'center';
            const hasButtons = Boolean(banner.buttonText || banner.secondaryButtonText);
            const hasContent = Boolean(
              banner.subtitle || banner.heading || banner.description || hasButtons
            );
            const wholeSlideLink = !previewMode && !hasButtons && banner.buttonLink;
            const Heading = idx === 0 ? 'h1' : 'h2';
            const image = (
              <SlideImage banner={banner} eager={idx === 0} posClass={posClass} />
            );

            return (
              <div
                key={banner.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${count}`}
                aria-hidden={!active}
                className={cn(
                  'absolute inset-0 transition-opacity duration-1000',
                  active ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                )}
              >
                {wholeSlideLink ? (
                  <Link
                    to={getSafeLink(banner.buttonLink)}
                    tabIndex={active ? 0 : -1}
                    aria-label={banner.heading || banner.name}
                    className="absolute inset-0"
                  >
                    {image}
                  </Link>
                ) : (
                  image
                )}

                {banner.overlayStrength > 0 && (
                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0',
                      getOverlayClass(banner.overlayStrength, banner.textTheme ?? 'light')
                    )}
                  />
                )}

                {hasContent && (
                  <>
                    <div
                      className={cn(
                        'pointer-events-none absolute inset-0',
                        centered
                          ? darkText ? 'bg-white/35' : 'bg-black/30'
                          : darkText
                            ? 'bg-gradient-to-r from-white/80 via-white/30 to-transparent'
                            : 'bg-gradient-to-r from-black/65 via-black/25 to-transparent'
                      )}
                    />

                    <div
                      className={cn(
                        'pointer-events-none relative z-10 flex h-full flex-col justify-center px-6 pb-4 sm:px-12 md:px-20 lg:px-24',
                        align.wrapper
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] sm:max-w-xl',
                          !reducedMotion && 'transition duration-700',
                          active ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
                          darkText ? 'text-[#171717]' : 'text-white',
                          align.content
                        )}
                      >
                        {banner.subtitle && (
                          <p className="mb-2 hidden text-sm font-medium sm:block">
                            {banner.subtitle}
                          </p>
                        )}

                        {banner.heading && (
                          <Heading className="line-clamp-2 text-balance font-display text-2xl font-medium leading-[1.12] tracking-[-0.025em] sm:text-3xl md:text-[40px] xl:text-[56px]">
                            {banner.heading}
                          </Heading>
                        )}

                        {banner.description && (
                          <p
                            className={cn(
                              'mt-3 hidden max-w-md text-sm leading-6 opacity-90 md:line-clamp-2 xl:text-base xl:leading-7',
                              centered && 'mx-auto'
                            )}
                          >
                            {banner.description}
                          </p>
                        )}

                        {hasButtons && (
                          <div
                            className={cn(
                              'pointer-events-auto mt-3 flex flex-wrap gap-2.5 sm:mt-5 xl:mt-7',
                              align.actions
                            )}
                          >
                            {banner.buttonText && (
                              <Link
                                to={previewMode ? '#' : getSafeLink(banner.buttonLink)}
                                tabIndex={active ? 0 : -1}
                                className={cn(
                                  buttonClass,
                                  darkText
                                    ? 'bg-[#171717] text-white hover:bg-[#3A3A3A]'
                                    : 'bg-white text-[#171717] hover:bg-[#E9E9E9]'
                                )}
                              >
                                {banner.buttonText}
                              </Link>
                            )}

                            {banner.secondaryButtonText && (
                              <Link
                                to={previewMode ? '#' : getSafeLink(banner.secondaryButtonLink)}
                                tabIndex={active ? 0 : -1}
                                className={cn(
                                  buttonClass,
                                  'border',
                                  darkText
                                    ? 'border-[#171717] hover:bg-[#171717] hover:text-white'
                                    : 'border-white hover:bg-white hover:text-[#171717]'
                                )}
                              >
                                {banner.secondaryButtonText}
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {count > 1 && (
            <>
              <button type="button" onClick={goPrev} aria-label="Previous slide" className={cn(arrowClass, 'left-4')}>
                <ChevronLeft size={20} strokeWidth={1.5} />
              </button>
              <button type="button" onClick={goNext} aria-label="Next slide" className={cn(arrowClass, 'right-4')}>
                <ChevronRight size={20} strokeWidth={1.5} />
              </button>

              <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 gap-2 sm:bottom-4">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    aria-current={idx === activeIndex ? 'true' : undefined}
                    onClick={() => setActiveIndex(idx)}
                    className="py-2"
                  >
                    <span
                      className={cn(
                        'block h-[3px] w-6 rounded-full shadow sm:w-9',
                        idx === activeIndex ? 'bg-white' : 'bg-white/40'
                      )}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}