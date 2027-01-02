import { useCallback, useEffect, useRef, useState } from 'react';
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

// Image ke bilkul darmiyan (neeche wale naam ki jagah nikaal kar)
const arrowButton =
  'absolute top-[calc(50%-20px)] z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#171717] shadow-[0_4px_16px_rgba(0,0,0,0.18)] transition-all duration-200 hover:bg-[#171717] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] disabled:pointer-events-none disabled:opacity-0';

export function CategorySlider({
  categories,
  heading = 'Explore Categories',
  subheading = 'Discover pieces designed for everyday expression.',
  buttonText = 'View all',
  buttonLink = '/shop',
  previewMode = false,
}: CategorySliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const count = categories.length;

  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({
      start: track.scrollLeft <= 8,
      end: track.scrollLeft >= track.scrollWidth - track.clientWidth - 8,
    });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [count, updateEdges]);

  const slide = (direction: number) => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({
      left: direction * (card.offsetWidth + gap),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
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
    <section className="bg-white py-6 sm:py-8 lg:py-10">
      <div className="mz-container">
        {/* Heading */}
        <div className="mb-6 text-center">
          <h2 className="font-display text-[28px] font-medium leading-tight tracking-[-0.03em] text-[#171717] sm:text-[32px] lg:text-[36px]">
            {heading}
          </h2>
          {subheading && <p className="mt-2 text-sm leading-6 text-[#000000]">{subheading}</p>}
        </div>

        {/* Cards aur side arrows */}
        <div className="relative">
          <div
            ref={trackRef}
            onScroll={updateEdges}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4 lg:gap-5"
          >
            {categories.map((category) => (
              <Link
                key={category.id}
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

          {!(edges.start && edges.end) && (
            <>
              <button type="button" onClick={() => slide(-1)} disabled={edges.start} aria-label="Previous category" className={`${arrowButton} left-2 lg:-left-5`}>
                <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
              </button>
              <button type="button" onClick={() => slide(1)} disabled={edges.end} aria-label="Next category" className={`${arrowButton} right-2 lg:-right-5`}>
                <ChevronRight aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </>
          )}
        </div>

        {buttonText && <div className="mt-6 text-center">{viewAll}</div>}
      </div>
    </section>
  );
}