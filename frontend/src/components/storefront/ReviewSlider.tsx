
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
  brandName,
  eyebrow = 'Client Voices',
  heading = 'Verified Customer Reviews',
  subheading = 'Real feedback. Genuine experiences.',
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
    <section className="border-y border-[#EAEAEA] bg-[#F5F5F5] py-7 sm:py-10 md:py-12">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 md:px-8">

        {/* Header */}
        <div className="mb-5 flex flex-col items-start gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between md:mb-8">
          <div>
            <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#626B55] sm:text-[10px] sm:tracking-[0.24em]">
              {brandName} / {eyebrow}
            </p>

            <h2 className="font-display text-[23px] font-semibold leading-tight tracking-tight text-[#111] min-[380px]:text-[26px] md:text-[34px]">
              {heading}
            </h2>

            <p className="mt-2 max-w-xl text-xs leading-5 text-[#777] sm:text-[13px]">
              {subheading || 'Real feedback. Genuine experiences.'}
            </p>
          </div>

          {buttonText && (
            <Link
              to={previewMode ? '#' : getSafeLink(buttonLink)}
              className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-[#DADADA] bg-white px-4 text-[11px] font-semibold text-[#222] transition-colors hover:border-[#25271f] hover:bg-[#25271f] hover:text-white sm:hidden"
            >
              {buttonText}
              <ArrowRight size={14} />
            </Link>
          )}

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
          className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-2 sm:gap-5 sm:px-2 md:gap-6"
        >
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex min-h-[220px] w-[calc(100%-4px)] shrink-0 snap-start flex-col rounded-xl border border-[#E5E5E5] bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#BDBDBD] hover:shadow-lg min-[480px]:w-[82%] sm:min-h-[250px] sm:w-[calc((100%-20px)/2)] sm:p-6 lg:w-[calc((100%-48px)/3)] md:p-7"
            >
              {/* Rating */}
              <div className="mb-5 flex items-center justify-between sm:mb-7">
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

                <p className="text-[13px] leading-7 text-[#626262] sm:text-[14px] sm:leading-[1.9]">
                  {rev.comment}
                </p>
              </div>

              {/* Divider */}
              <div className="my-4 h-px bg-[#EAEAEA] sm:my-6" />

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
          <div className="mt-2 flex justify-end sm:mt-4">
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
