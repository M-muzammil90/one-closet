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

const arrowButton =
  'flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E5E5] text-[#171717] transition-colors duration-300 hover:border-[#171717] hover:bg-[#171717] hover:text-white';

export function CategorySlider({
  categories,
  eyebrow = 'The collection',
  heading = 'Explore Categories',
  subheading = 'Discover pieces designed for everyday expression.',
  buttonText = 'View all',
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
      const first = cardRefs.current[0];
      if (!target || !first) return;

      container.scrollTo({
        left: target.offsetLeft - first.offsetLeft,
        behavior: 'smooth',
      });
      setActiveIndex(safeIndex);
    },
    [count]
  );

  const handleScroll = () => {
    const container = trackRef.current;
    const first = cardRefs.current[0];
    if (!container || !first) return;

    const maxScroll = container.scrollWidth - container.clientWidth;
    let closest = 0;
    let minDiff = Infinity;

    for (let index = 0; index < count; index += 1) {
      const card = cardRefs.current[index];
      if (!card) continue;

      const left = Math.min(card.offsetLeft - first.offsetLeft, maxScroll);
      const difference = Math.abs(left - container.scrollLeft);

      if (difference < minDiff) {
        minDiff = difference;
        closest = index;
      }
    }

    setActiveIndex(closest);
  };

  if (count === 0) return null;

  const viewAll = buttonText && (
    <Link
      to={previewMode ? '#' : getSafeLink(buttonLink)}
      className="group inline-flex items-center gap-2 text-sm font-medium text-[#171717]"
    >
      {buttonText}
      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  );

  return (
    <section className="overflow-hidden bg-white py-6 sm:py-8 lg:py-10">
      <div className="mz-container">
        {/* Heading */}
        <div className="mb-5 flex items-end justify-between gap-5">
          <div className="min-w-0">
           
            <h2 className="font-display text-[28px] font-medium leading-tight tracking-[-0.03em] text-[#171717] sm:text-[32px] lg:text-[36px]">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2 max-w-[460px] text-sm leading-6 text-[#000000]">
                {subheading}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-6">
            <div className="hidden sm:block">{viewAll}</div>

            {count > 1 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => scrollToSlide(activeIndex - 1)}
                  aria-label="Previous category"
                  className={arrowButton}
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSlide(activeIndex + 1)}
                  aria-label="Next category"
                  className={arrowButton}
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cards */}
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4 lg:gap-5"
        >
          {categories.map((category, index) => (
            <Link
              key={category.id}
              ref={(element) => {
                cardRefs.current[index] = element;
              }}
              to={previewMode ? '#' : `/category/${category.slug}`}
              onClick={previewMode ? (event) => event.preventDefault() : undefined}
              className={cn(
                'group block shrink-0 snap-start',
                'w-[72%] min-[480px]:w-[48%] sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#171717]'
              )}
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#F5F5F5]">
                <BrandImage
                  src={category.image}
                  fallbackSrc={STUDIO_ASSETS.menEditorial}
                  alt={category.name}
                  preset="top"
                  fit="cover"
                  className="transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                />
              </div>

              <h3 className="mt-3 text-center font-display text-lg font-medium text-[#171717] sm:text-xl">
                <span className="bg-gradient-to-r from-current to-current bg-[length:0%_1px] bg-bottom bg-no-repeat pb-1 transition-[background-size] duration-500 group-hover:bg-[length:100%_1px]">
                  {category.name}
                </span>
              </h3>
            </Link>
          ))}
        </div>

        {buttonText && <div className="mt-5 text-center sm:hidden">{viewAll}</div>}
      </div>
    </section>
  );
}