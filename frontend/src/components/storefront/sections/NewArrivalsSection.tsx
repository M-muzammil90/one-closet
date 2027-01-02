import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomepageSection, Product } from '../../../types';
import { getSafeLink } from '../../../utils/format';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { EmptyState, SectionError } from '../../common/RecoveryUI';
import { ProductGridSkeleton } from '../../common/Skeletons';
import { PageLoader } from '../../common/ZevranoLoader';
import { ProductCard } from '../ProductCard';

interface NewArrivalsSectionProps {
  section: HomepageSection;
  activeProducts: Product[];
  productsStatus: ResourceLoadStatus;
  onRetry: () => void;
  previewMode?: boolean;
}

const MAX_SLIDES = 12;

const arrowClass =
  'absolute top-[38%] z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-200 bg-white text-[#171717] shadow-md transition-colors hover:bg-[#171717] hover:text-white disabled:pointer-events-none disabled:opacity-0';

export function NewArrivalsSection({
  section,
  activeProducts,
  productsStatus,
  onRetry,
  previewMode = false,
}: NewArrivalsSectionProps) {
  // Slider ke liye 4 se zyada products chahiye
  const picked =
    section.productIds && section.productIds.length > 0
      ? section.productIds
          .map((id) => activeProducts.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))
      : activeProducts.filter((p) => p.newArrival);
  const rest = activeProducts.filter((p) => !picked.some((np) => np.id === p.id));
  const list = [...picked, ...rest].slice(0, MAX_SLIDES);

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
  }, [list.length, updateEdges]);

  const slide = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * track.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  return (
    <section className="mz-section">
      <div className="mz-container">
        <div className="mb-7 text-center">
          <p className="text-sm text-neutral-500">{section.eyebrow || 'Latest Drop'}</p>
          <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.02em] text-[#171717] md:text-[32px]">
            {section.heading ?? 'New Arrivals'}
          </h2>
          {section.subheading && <p className="mt-2 text-sm text-neutral-500">{section.subheading}</p>}
        </div>

        {list.length > 0 ? (
          <>
            <div className="relative">
              <div
                ref={trackRef}
                onScroll={updateEdges}
                className="flex snap-x snap-mandatory gap-3 overflow-x-auto sm:gap-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {list.map((product) => (
                  <div
                    key={product.id}
                    className="w-[calc((100%-12px)/2)] shrink-0 snap-start sm:w-[calc((100%-32px)/3)] md:w-[calc((100%-48px)/4)]"
                  >
                    <ProductCard product={product} previewMode={previewMode} />
                  </div>
                ))}
              </div>

              {!(edges.start && edges.end) && (
                <>
                  <button type="button" onClick={() => slide(-1)} disabled={edges.start} aria-label="Previous products" className={`${arrowClass} left-1 lg:-left-5`}>
                    <ChevronLeft aria-hidden="true" size={20} />
                  </button>
                  <button type="button" onClick={() => slide(1)} disabled={edges.end} aria-label="Next products" className={`${arrowClass} right-1 lg:-right-5`}>
                    <ChevronRight aria-hidden="true" size={20} />
                  </button>
                </>
              )}
            </div>

            <div className="mt-8 text-center">
              <Link
                to={previewMode ? '#' : getSafeLink(section.buttonLink ?? '/collections/new-season')}
                className="inline-flex min-h-11 items-center rounded-full bg-[#171717] px-7 text-sm font-semibold text-white transition-colors hover:bg-black"
              >
                {section.buttonText ?? 'View all'}
              </Link>
            </div>
          </>
        ) : productsStatus === 'loading' || productsStatus === 'idle' ? (
          <div className="space-y-4">
            <PageLoader variant="inline" delayMs={0} label="Loading New Arrivals…" />
            <ProductGridSkeleton count={4} />
          </div>
        ) : productsStatus === 'error' ? (
          <SectionError message="Products are temporarily unavailable." onRetry={onRetry} />
        ) : (
          <EmptyState
            title="New arrivals coming soon"
            description="Fresh seasonal pieces added in Admin will display here."
          />
        )}
      </div>
    </section>
  );
}