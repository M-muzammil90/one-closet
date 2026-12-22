
import { useRef } from 'react';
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

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={15}
          className={cn(
            star <= rating
              ? 'fill-[#171717] text-[#171717]'
              : 'text-[#D6D6D6]'
          )}
        />
      ))}
    </div>
  );
}

export function ReviewSlider({
  reviews,
  heading = 'Verified Customer Reviews',
  buttonText = 'Shop All Pieces',
  buttonLink = '/shop',
  previewMode = false,
}: ReviewSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const slide = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;

    track.scrollBy({
      left: direction * track.clientWidth,
      behavior: 'smooth',
    });
  };

  if (!reviews.length) return null;

  return (
    <section className="border-y border-[#EAEAEA] bg-[#F5F5F5] py-14 md:py-20">
      <div className="mx-auto max-w-[1320px] px-5 md:px-8">

        {/* Header */}
        <div className="mb-8 flex items-end justify-between gap-4 md:mb-10">
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.28em] text-[#777]">
              ZAVRENO / CUSTOMER STORIES
            </p>

            <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#111] md:text-[34px]">
              {heading}
            </h2>

            <p className="mt-2 text-[13px] text-[#777]">
              Real feedback. Genuine experiences.
            </p>
          </div>

          <div className="hidden items-center gap-3 sm:flex">
            {buttonText && (
              <Link
                to={previewMode ? '#' : getSafeLink(buttonLink)}
                className="mr-3 flex items-center gap-2 text-[12px] font-semibold text-[#222] hover:underline"
              >
                {buttonText}
                <ArrowRight size={15} />
              </Link>
            )}

            <button
              type="button"
              onClick={() => slide(-1)}
              aria-label="Previous reviews"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DADADA] bg-white transition hover:bg-black hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => slide(1)}
              aria-label="Next reviews"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DADADA] bg-white transition hover:bg-black hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Slider */}
        <div
          ref={trackRef}
          className="-mx-2 flex snap-x snap-mandatory gap-5 overflow-x-auto px-2 pb-3 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:gap-6"
        >
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex min-h-[270px] w-[88%] shrink-0 snap-start flex-col rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#BDBDBD] hover:shadow-lg sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-48px)/3)] md:p-7"
            >
              {/* Rating */}
              <div className="mb-7 flex items-center justify-between">
                <Stars rating={rev.rating} />

                {rev.verifiedPurchase && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#555]">
                    <BadgeCheck size={14} />
                    Verified
                  </span>
                )}
              </div>

              {/* Review Content */}
              <div className="flex-1">
                {rev.title && (
                  <h3 className="mb-3 text-[16px] font-semibold text-[#111]">
                    {rev.title}
                  </h3>
                )}

                <p className="text-[14px] leading-[1.9] text-[#626262]">
                  {rev.comment}
                </p>
              </div>

              {/* Divider */}
              <div className="my-6 h-px bg-[#EAEAEA]" />

              {/* Customer */}
              <div>
                <p className="truncate text-[13px] font-bold capitalize text-[#111]">
                  {rev.customerName}
                </p>

                <p className="mt-1 text-[11px] text-[#929292]">
                  {formatShortDate(rev.createdAt)}
                </p>
              </div>

              {/* Product */}
              {rev.productTitle && (
                <div className="mt-4 border-t border-[#EEEEEE] pt-3">
                  <p className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-[#999]">
                    Purchased Product
                  </p>
                  <p className="truncate text-[12px] font-medium text-[#333]">
                    {rev.productTitle}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>

        {/* Slider Controls */}
        {reviews.length > 1 && (
          <div className="mt-5 flex items-center justify-between">
            <p className="text-[11px] text-[#888]">
              Swipe to explore customer reviews
            </p>

            <div className="flex gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => slide(-1)}
                aria-label="Previous reviews"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DADADA] bg-white hover:bg-black hover:text-white"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                onClick={() => slide(1)}
                aria-label="Next reviews"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DADADA] bg-white hover:bg-black hover:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

      </div>
    </section>
  );
}
