import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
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
        {/* Clean Editorial Header */}
        <div className="mb-5 flex flex-col gap-3 border-b border-[#E8E3DC] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {eyebrow && (
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B6B6B]">
                {eyebrow}
              </p>
            )}
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-0.015em] text-[#171717] md:text-[30px]">
              {heading}
            </h2>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            {buttonText && (
              <Link
                to={previewMode ? '#' : getSafeLink(buttonLink)}
                className="group inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#171717] transition-colors hover:text-[#111111] whitespace-nowrap shrink-0"
              >
                <span className="border-b border-[#171717]/40 pb-0.5 transition-colors group-hover:border-[#8C7258]">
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
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next collection"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Horizontal Snap Slider Track (4 cards on desktop, 3 on tablet, peek on mobile) */}
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-0.5 pt-1 pb-4 sm:gap-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleCollections.map((col, idx) => {
            const pieceCount = col.productIds.filter((id) => activeProductIds.has(id)).length;
            return (
              <Link
                key={col.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                to={previewMode ? '#' : `/collections/${col.slug}`}
                className={cn(
                  'group flex shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white shadow-[0_10px_24px_-20px_rgba(23,23,23,0.22)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[#E8E3DC] hover:shadow-[0_18px_32px_-20px_rgba(23,23,23,0.32)]',
                  previewMode
                    ? 'w-[58%] min-[420px]:w-[54%] sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)]'
                    : 'w-[62%] min-[420px]:w-[56%] sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)]'
                )}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E8E3DC] sm:aspect-square">
                  <BrandImage
                    src={col.image}
                    fallbackSrc={STUDIO_ASSETS.womenEditorial}
                    alt={col.title}
                    preset={col.imagePreset ?? 'center'}
                    fit="cover"
                    className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between border-t border-[#E8E3DC] bg-white p-2.5 sm:p-4">
                  <div>
                    <p className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B6B6B]">
                      {col.subtitle || 'Curated Capsule'}
                    </p>
                    <h3 className="mt-1 truncate font-display text-[13px] font-semibold tracking-[-0.01em] text-[#171717] sm:text-[15px]">
                      {col.title}
                    </h3>
                    {col.description && (
                      <p className="mt-1 hidden line-clamp-1 text-xs text-[#1F1F1F] sm:block">
                        {col.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-[#F3F3EF] pt-2 sm:mt-3 sm:pt-2.5">
                    <span className="text-[10px] font-medium text-[#77736D] tabular-nums sm:text-[11px]">
                      {pieceCount > 0 ? `${pieceCount} ${pieceCount === 1 ? 'Piece' : 'Pieces'}` : 'Seasonal Edit'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#171717] transition-colors group-hover:text-[#111111]">
                      Explore
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bottom Progress Indicator Bar */}
        {count > 1 && (
          <div className="mt-3.5 flex items-center justify-end">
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
                        : 'w-2 bg-[#E8E3DC] hover:bg-[#888885]'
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
