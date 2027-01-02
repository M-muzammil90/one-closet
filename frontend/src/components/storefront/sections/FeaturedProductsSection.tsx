import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { HomepageSection, Product } from '../../../types';
import { getSafeLink } from '../../../utils/format';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { EmptyState, SectionError } from '../../common/RecoveryUI';
import { ProductGridSkeleton } from '../../common/Skeletons';
import { PageLoader } from '../../common/ZevranoLoader';
import { ProductCard } from '../ProductCard';

interface FeaturedProductsSectionProps {
  section: HomepageSection;
  activeProducts: Product[];
  productsStatus: ResourceLoadStatus;
  onRetry: () => void;
  previewMode?: boolean;
}

const CARD_COUNT = 8;

export function FeaturedProductsSection({
  section,
  activeProducts,
  productsStatus,
  onRetry,
  previewMode = false,
}: FeaturedProductsSectionProps) {
  // Pehle admin ke chune hue (ya featured) products, phir baqi se 8 poore karein
  const chosen =
    section.productIds && section.productIds.length > 0
      ? section.productIds
          .map((id) => activeProducts.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))
      : activeProducts.filter((p) => p.featured);

  const rest = activeProducts.filter((p) => !chosen.some((c) => c.id === p.id));
  const list = [...chosen, ...rest].slice(0, CARD_COUNT);

  const buttonText = section.buttonText ?? 'View all products';

  return (
    <section className="bg-white py-10 lg:py-14">
      <div className="mz-container">
        <div className="mx-auto mb-7 max-w-xl text-center lg:mb-9">
          <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#171717] md:text-[32px]">
            {section.heading ?? 'Featured Products'}
          </h2>
          {section.subheading && (
            <p className="mt-2 text-sm leading-6 text-neutral-500">{section.subheading}</p>
          )}
        </div>

        {list.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-5">
            {list.map((product) => (
              <ProductCard key={product.id} product={product} previewMode={previewMode} />
            ))}
          </div>
        ) : productsStatus === 'loading' || productsStatus === 'idle' ? (
          <div className="space-y-4">
            <PageLoader variant="inline" delayMs={0} label="Loading Featured Pieces…" />
            <ProductGridSkeleton count={CARD_COUNT} />
          </div>
        ) : productsStatus === 'error' ? (
          <SectionError message="Products are temporarily unavailable." onRetry={onRetry} />
        ) : (
          <EmptyState
            title="No featured products published yet"
            description="Featured pieces selected in Admin will appear in this showcase."
          />
        )}

        {list.length > 0 && buttonText && (
          <div className="mt-9 text-center">
            <Link
              to={previewMode ? '#' : getSafeLink(section.buttonLink ?? '/shop?sort=featured')}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#171717] px-7 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              {buttonText}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}