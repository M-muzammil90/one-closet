import type { HomepageSection, Review } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { EmptyState, SectionError } from '../../common/RecoveryUI';
import { ReviewSkeleton } from '../../common/Skeletons';
import { ReviewSlider } from '../ReviewSlider';

interface CustomerReviewsSectionProps {
  section: HomepageSection;
  brandName: string;
  reviews: Review[];
  reviewsStatus: ResourceLoadStatus;
  onRetry: () => void;
  previewMode?: boolean;
}

export function CustomerReviewsSection({
  section,
  brandName,
  reviews,
  reviewsStatus,
  onRetry,
  previewMode = false,
}: CustomerReviewsSectionProps) {
  const approved = reviews
    .filter((r) => r.status === 'approved')
    .slice(0, section.maxItems ?? 12);

  if (approved.length > 0) {
    return (
      <ReviewSlider
        reviews={approved}
        brandName={brandName}
        eyebrow={section.eyebrow || 'Client Voices'}
        heading={section.heading || 'Verified Customer Reviews'}
        subheading={section.subheading || section.body}
        buttonText={section.buttonText || 'Shop All Pieces'}
        buttonLink={section.buttonLink || '/shop'}
        previewMode={previewMode}
      />
    );
  }

  return (
    <section className="mz-section border-t border-[#E8E3DC] bg-[#F8F7F4]">
      <div className="mz-container">
        <div className="border-b border-[#E5E4DE] pb-5">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#A58B70]">
            {section.eyebrow || 'Client Voices'}
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-3xl">
            {section.heading || 'Verified Customer Reviews'}
          </h2>
        </div>

        {reviewsStatus === 'loading' || reviewsStatus === 'idle' ? (
          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <ReviewSkeleton />
            <ReviewSkeleton />
            <div className="hidden lg:block">
              <ReviewSkeleton />
            </div>
          </div>
        ) : reviewsStatus === 'error' ? (
          <div className="mt-7">
            <SectionError
              message="Customer reviews are temporarily unavailable."
              onRetry={onRetry}
            />
          </div>
        ) : (
          <EmptyState
            className="mt-7 bg-white"
            title="No approved reviews published yet"
            description="Customer reviews submitted on product pages appear here once approved in Admin."
          />
        )}
      </div>
    </section>
  );
}
