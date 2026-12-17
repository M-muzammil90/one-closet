import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { cn, getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';

interface CollectionSliderProps {
  eyebrow?: string;
  heading?: string;
  buttonText?: string;
  buttonLink?: string;
  previewMode?: boolean;
}

export function CollectionSlider({
  eyebrow = 'Curated Edits',
  heading = 'Explore Collections',
  buttonText = 'All collections',
  buttonLink = '/collections',
  previewMode = false,
}: CollectionSliderProps) {
  const collections = useCatalogStore((s) => s.collections);
  const products = useCatalogStore((s) => s.products);

  const visibleCollections = useMemo(
    () =>
      [...collections]
        .filter((c) => c.visible)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [collections]
  );

  const activeProductIds = useMemo(
    () => new Set(products.filter((p) => p.status === 'active').map((p) => p.id)),
    [products]
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = visibleCollections.length;

  const scrollToSlide = useCallback(
    (index: number) => {
      const container = trackRef.current;
      if (!container || count === 0) return;
      const safeIndex = ((index % count) + count) % count;
      const target = cardRefs.current[safeIndex];
      if (!target) return;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      container.scrollTo({
        left: Math.min(target.offsetLeft, maxScroll),
        behavior: 'smooth',
      });
      setActiveIndex(safeIndex);
    },
    [count]
  );

  const goPrev = () => {
    scrollToSlide(activeIndex <= 0 ? count - 1 : activeIndex - 1);
  };

  const goNext = () => {
    scrollToSlide(activeIndex >= count - 1 ? 0 : activeIndex + 1);
  };

  useEffect(() => {
    if (count <= 1 || paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % count;
        const container = trackRef.current;
        const target = cardRefs.current[next];
        if (container && target) {
          const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
          container.scrollTo({
            left: Math.min(target.offsetLeft, maxScroll),
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 5200);

    return () => window.clearInterval(timer);
  }, [count, paused]);

  const handleScroll = () => {
    const container = trackRef.current;
    if (!container || count === 0) return;
    const scrollLeft = container.scrollLeft;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    let closest = 0;
    let minDiff = Infinity;
    for (let i = 0; i < count; i += 1) {
      const card = cardRefs.current[i];
      if (!card) continue;
      const clampedLeft = Math.min(card.offsetLeft, maxScroll);
      const diff = Math.abs(clampedLeft - scrollLeft);
      if (diff <= minDiff) {
        minDiff = diff;
        closest = i;
      }
    }
    if (closest !== activeIndex) {
      setActiveIndex(closest);
    }
  };

  if (count === 0) return null;

  return (
    <section
      aria-label="Collections slider"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pt-5 pb-6 md:pt-6 md:pb-8"
    >
      <div className="mz-container">
        {/* Clean Editorial Slider Header */}
        <div className="mb-4 flex flex-col gap-2.5 border-b border-[#E8E8E5] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {eyebrow && (
              <p className="text-xs font-medium tracking-[0.12em] text-[#626B55]">
                {eyebrow}
              </p>
            )}
            <h2 className="mt-0.5 font-display text-xl font-medium tracking-[-0.015em] text-[#171717] md:text-2xl">
              {heading}
            </h2>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            {buttonText && (
              <Link
                to={previewMode ? '#' : getSafeLink(buttonLink)}
                className="group inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#171717] transition-colors hover:text-[#343B2E] whitespace-nowrap shrink-0"
              >
                <span className="border-b border-[#171717]/40 pb-0.5 transition-colors group-hover:border-[#343B2E]">
                  {buttonText}
                </span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            )}

            {count > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous collection"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D6CE] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next collection"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D6CE] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Horizontal Snap Slider Track (1 card mobile peek, 2 tablet, 3 desktop) */}
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-smooth lg:gap-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleCollections.map((col, idx) => {
            const pieceCount = col.productIds.filter((id) => activeProductIds.has(id)).length;
            const slideNum = String(idx + 1).padStart(2, '0');
            return (
              <Link
                key={col.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                to={previewMode ? '#' : `/collections/${col.slug}`}
                className={cn(
                  'group relative block shrink-0 snap-start overflow-hidden rounded-xl bg-[#ECECE7]',
                  previewMode
                    ? 'h-[175px] w-[82%] sm:w-[calc((100%-14px)/2)] lg:w-[calc((100%-32px)/3)]'
                    : 'h-[210px] w-[86%] sm:h-[220px] sm:w-[calc((100%-14px)/2)] lg:h-[240px] lg:w-[calc((100%-32px)/3)]'
                )}
              >
                <BrandImage
                  src={col.image}
                  alt={col.title}
                  preset={col.imagePreset ?? 'top'}
                  className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/30 to-black/10 transition-opacity duration-300 group-hover:from-black/88" />

                {/* Top quiet unboxed metadata */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white/85">
                  <span className="shrink-0 font-mono text-[10px] font-medium tracking-[0.08em] tabular-nums sm:text-[11px]">
                    {slideNum} · {pieceCount} {pieceCount === 1 ? 'Piece' : 'Pieces'}
                  </span>
                  <span className="truncate text-right text-[10px] font-medium tracking-[0.08em] uppercase text-white/80 sm:text-[11px]">
                    {col.subtitle}
                  </span>
                </div>

                {/* Bottom collection details + CTA */}
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2.5 p-3.5 text-white sm:p-4">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-medium tracking-[-0.015em] sm:text-lg lg:text-xl">
                      {col.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-white/80">
                      {col.description}
                    </p>
                  </div>

                  <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/40 bg-black/25 px-3 text-[11px] font-medium text-white backdrop-blur-sm whitespace-nowrap shrink-0 transition-colors duration-150 group-hover:border-white group-hover:bg-white group-hover:text-[#171717] sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs">
                    Shop Edit
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bottom Progress Indicator Bar */}
        {count > 1 && (
          <div className="mt-3.5 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#666663] tabular-nums">
              {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>

            <div role="tablist" aria-label="Choose collection slide" className="flex items-center gap-1.5">
              {visibleCollections.map((col, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={col.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`View ${col.title} collection`}
                    onClick={() => scrollToSlide(idx)}
                    className={cn(
                      'h-1.5 rounded-full transition-all duration-200',
                      active
                        ? 'w-6 bg-[#171717]'
                        : 'w-2 bg-[#D4D6CE] hover:bg-[#888885]'
                    )}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
