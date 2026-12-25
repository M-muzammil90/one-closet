
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import type { Category, Product } from '../../types';
import { cn, getSafeLink } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';

interface CategorySliderProps {
  categories: Category[];
  products: Product[];
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  buttonText?: string;
  buttonLink?: string;
  previewMode?: boolean;
}

const EDITORIAL_BADGES = [
  'JUST DROPPED',
  'CURATED EDIT',
  'GOING FAST',
  'MOST WANTED',
  'STUDIO PICK',
  'ESSENTIAL',
];

export function CategorySlider({
  categories,
  products,
  eyebrow = 'Departments',
  heading = 'Shop by Category',
  subheading,
  buttonText = 'Browse all',
  buttonLink = '/shop',
  previewMode = false,
}: CategorySliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const count = categories.length;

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

  const goPrev = () => scrollToSlide(activeIndex <= 0 ? count - 1 : activeIndex - 1);
  const goNext = () => scrollToSlide(activeIndex >= count - 1 ? 0 : activeIndex + 1);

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
    <section className="bg-white pt-4 pb-5 sm:pt-5 sm:pb-6 lg:pt-6 lg:pb-7">
      <div className="mz-container">
        <div className="mb-4 flex flex-col gap-3 border-b border-[#E8E3DC] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {eyebrow && (
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#070707]">
                {eyebrow}
              </p>
            )}
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-0.015em] text-[#171717] md:text-[30px]">
              {heading}
            </h2>
            {subheading && <p className="mt-1 text-sm text-[#1F1F1F]">{subheading}</p>}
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
                  aria-label="Previous category"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next category"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4 cards visible on desktop, remaining categories slide horizontally */}
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-0.5 pt-2 pb-4 sm:gap-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((cat, idx) => {
            const pieceCount = products.filter((p) => p.categoryId === cat.id).length;
            const badgeText =
              pieceCount > 0
                ? `${pieceCount} ${pieceCount === 1 ? 'PIECE' : 'PIECES'}`
                : EDITORIAL_BADGES[idx % EDITORIAL_BADGES.length];

            return (
              <Link
                key={cat.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                to={previewMode ? '#' : `/category/${cat.slug}`}
                className={cn(
                  'group relative block shrink-0 snap-start transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1',
                  previewMode
                    ? 'w-[58%] min-[420px]:w-[54%] sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)]'
                    : 'w-[62%] min-[420px]:w-[56%] sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)]'
                )}
              >
                <div className="overflow-hidden rounded-xl border border-[#171717]/15 bg-[#171717] shadow-[0_14px_28px_-18px_rgba(23,23,23,0.28)] transition-shadow duration-300 group-hover:shadow-[0_20px_34px_-18px_rgba(23,23,23,0.38)]">
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#E8E3DC] sm:aspect-[3/4]">
                    <BrandImage
                      src={cat.image}
                      fallbackSrc={STUDIO_ASSETS.menEditorial}
                      alt={cat.name}
                      preset="top"
                      fit="cover"
                      className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

                    <span
                      className={cn(
                        'absolute bottom-2.5 left-2.5 rounded-md px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-white shadow-sm',
                        idx % 2 === 0 ? 'bg-[#B92B38]' : 'bg-[#8C7258]'
                      )}
                    >
                      {badgeText}
                    </span>
                  </div>

                  <div className="bg-[#171717] px-2.5 py-2 text-center sm:px-3 sm:py-2.5">
                    <h3 className="truncate font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-white sm:text-[13px] sm:tracking-[0.1em]">
                      {cat.name}
                    </h3>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {count > 1 && (
          <div className="mt-1 flex items-center justify-end">
            <div role="tablist" aria-label="Choose category slide" className="flex items-center gap-1.5">
              {categories.map((cat, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`View ${cat.name} category`}
                    onClick={() => scrollToSlide(idx)}
                    className={cn(
                      'h-1.5 rounded-full transition-all duration-200',
                      active ? 'w-6 bg-[#171717]' : 'w-2 bg-[#E8E3DC] hover:bg-[#888885]'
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