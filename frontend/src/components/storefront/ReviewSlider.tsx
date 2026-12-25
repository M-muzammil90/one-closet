import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, BadgeCheck, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Review } from '../../types';
import { cn, formatShortDate, getSafeLink } from '../../utils/format';

interface ReviewSliderProps {
  reviews: Review[];
  brandName: string;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  buttonText?: string;
  buttonLink?: string;
  previewMode?: boolean;
}

const arrowClass =
  'flex h-11 w-11 items-center justify-center rounded-full border border-[#DEDEDA] bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white disabled:pointer-events-none disabled:opacity-35';

function Stars({ rating }: { rating: number }) {
  return (
    <div role="img" aria-label={`${rating} out of 5 stars`} className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          size={16}
          className={cn(
            star <= rating ? 'fill-[#C08A2E] text-[#C08A2E]' : 'fill-[#E7E7E4] text-[#E7E7E4]'
          )}
        />
      ))}
    </div>
  );
}

export function ReviewSlider({
  reviews,
  brandName,
  eyebrow = 'Client Voices',
  heading = 'Verified Customer Reviews',
  subheading,
  buttonText = 'Shop All Pieces',
  buttonLink = '/shop',
  previewMode = false,
}: ReviewSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  // Pehle / aakhri card par arrow disable karne ke liye
  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const start = track.scrollLeft <= 8;
    const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [reviews.length, updateEdges]);

  const slide = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' });
  };

  if (!reviews.length) return null;

  const hasOverflow = !(edges.start && edges.end);

  return (
    <section className="border-t border-[#EDEDEA] bg-white py-10 md:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#626B55]">
              {brandName} / {eyebrow}
            </p>
            <h2 className="mt-2 font-display text-2xl font-medium leading-tight tracking-[-0.02em] text-[#171717] md:text-[34px]">
              {heading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#5F5F5B]">
              {subheading || 'Real feedback. Genuine experiences.'}
            </p>
          </div>

          {buttonText && (
            <Link
              to={previewMode ? '#' : getSafeLink(buttonLink)}
              className="group inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full border border-[#171717] px-5 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#171717] hover:text-white md:self-auto"
            >
              {buttonText}
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>

        {/* Cards */}
        <div
          ref={trackRef}
          onScroll={updateEdges}
          className="-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] motion-reduce:scroll-auto lg:gap-6 [&::-webkit-scrollbar]:hidden"
        >
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex w-[88%] shrink-0 snap-start flex-col rounded-2xl border border-[#E7E7E4] bg-white p-5 shadow-[0_1px_2px_rgba(23,23,23,0.04),0_8px_24px_-18px_rgba(23,23,23,0.18)] transition-colors duration-300 hover:border-[#BFBFB9] sm:w-[calc((100%-16px)/2)] sm:p-6 lg:w-[calc((100%-48px)/3)] lg:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <Stars rating={rev.rating} />
                {rev.verifiedPurchase && (
                  <span className="flex items-center gap-1 rounded-full bg-[#F1F5EE] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#46603A]">
                    <BadgeCheck aria-hidden="true" size={13} />
                    Verified
                  </span>
                )}
              </div>

              <div className="mt-5 flex-1">
                {rev.title && (
                  <h3 className="mb-2 text-base font-semibold text-[#171717]">{rev.title}</h3>
                )}
                <p className="break-words text-sm leading-7 text-[#4F4F4B]">{rev.comment}</p>
              </div>

              <div className="mt-6 flex items-center gap-3 border-t border-[#EDEDEA] pt-4">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#171717] text-sm font-semibold uppercase text-white"
                >
                  {rev.customerName?.trim().charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold capitalize text-[#171717]">
                    {rev.customerName}
                  </p>
                  <p className="text-xs text-[#73736E]">{formatShortDate(rev.createdAt)}</p>
                </div>
              </div>

              {rev.productTitle && (
                <p className="mt-4 truncate rounded-lg bg-[#F7F7F5] px-3 py-2 text-xs text-[#5F5F5B]">
                  Purchased: <span className="font-medium text-[#171717]">{rev.productTitle}</span>
                </p>
              )}
            </article>
          ))}
        </div>

        {/* Arrows */}
        {hasOverflow && (
          <div className="mt-4 flex justify-center gap-3 md:justify-end">
            <button
              type="button"
              onClick={() => slide(-1)}
              disabled={edges.start}
              aria-label="Previous reviews"
              className={arrowClass}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => slide(1)}
              disabled={edges.end}
              aria-label="Next reviews"
              className={arrowClass}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}