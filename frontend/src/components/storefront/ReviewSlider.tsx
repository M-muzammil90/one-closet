import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ArrowLeft, ArrowRight } from 'lucide-react';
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

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2';

const arrowClass = cn(
  'flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-[#171717] transition-colors hover:border-[#171717] hover:bg-[#171717] hover:text-white disabled:pointer-events-none disabled:opacity-30',
  focusRing
);

function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  const filled = Math.min(5, Math.max(0, Math.round(rating || 0)));

  return (
    <div role="img" aria-label={`${filled} out of 5 stars`} className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          size={size}
          className={cn('fill-current', star <= filled ? 'text-[#F5A623]' : 'text-neutral-300')}
        />
      ))}
    </div>
  );
}

export function ReviewSlider({
  reviews,
  heading = 'What Our Customers Say',
  buttonText = 'Shop All Pieces',
  buttonLink = '/shop',
  previewMode = false,
}: ReviewSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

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
  }, [reviews.length, updateEdges]);

  const slide = (direction: number) => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    track.scrollBy({
      left: direction * (card.offsetWidth + 16),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  if (!reviews.length) return null;

  const average =
    reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length;
  const hasOverflow = !(edges.start && edges.end);

  return (
    <section aria-label="Customer reviews" className="bg-white py-10 lg:py-14">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em] text-[#171717] sm:text-[32px]">
              {heading}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Stars rating={average} />
              <span className="font-semibold text-[#171717]">{average.toFixed(1)}</span>
              <span className="text-neutral-500">
                ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          </div>

          {hasOverflow && (
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => slide(-1)} disabled={edges.start} aria-label="Previous reviews" className={arrowClass}>
                <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.5} />
              </button>
              <button type="button" onClick={() => slide(1)} disabled={edges.end} aria-label="Next reviews" className={arrowClass}>
                <ArrowRight aria-hidden="true" size={18} strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        {/* Cards */}
        <div
          ref={trackRef}
          onScroll={updateEdges}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex w-[86%] shrink-0 snap-start flex-col rounded-2xl bg-[#F4F4F2] p-6 sm:w-[calc((100%-16px)/2)] lg:w-[calc((100%-32px)/3)]"
            >
              <Stars rating={rev.rating} />

              <div className="mt-4 flex-1">
                {rev.title && (
                  <h3 className="mb-1.5 text-base font-semibold text-[#171717]">{rev.title}</h3>
                )}
                <p className="break-words text-sm leading-7 text-[#4F4F4B]">{rev.comment}</p>
              </div>

              <div className="mt-5 flex items-center gap-3 border-t border-[#DEDEDA] pt-4">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#171717] text-sm font-semibold uppercase text-white"
                >
                  {rev.customerName?.trim().charAt(0) || '?'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold capitalize text-[#171717]">
                    {rev.customerName || 'Customer'}
                  </p>
                  <p className="truncate text-xs text-neutral-500">
                    {rev.verifiedPurchase ? 'Verified buyer, ' : ''}
                    {formatShortDate(rev.createdAt)}
                  </p>
                </div>
              </div>

              {rev.productTitle && (
                <p className="mt-3 truncate text-xs text-neutral-500">
                  Purchased: <span className="text-[#171717]">{rev.productTitle}</span>
                </p>
              )}
            </article>
          ))}
        </div>

        {buttonText && (
          <div className="mt-8 text-center">
            <Link
              to={previewMode ? '#' : getSafeLink(buttonLink)}
              onClick={previewMode ? (event) => event.preventDefault() : undefined}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-full bg-[#171717] px-7 text-sm font-semibold text-white transition-colors hover:bg-black',
                focusRing
              )}
            >
              {buttonText}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}