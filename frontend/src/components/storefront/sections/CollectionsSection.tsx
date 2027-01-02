import type { Collection, HomepageSection } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { EmptyState, SectionError } from '../../common/RecoveryUI';
import { BannerSkeleton } from '../../common/Skeletons';
import { CollectionSlider } from '../CollectionSlider';
import { SectionHeader } from './SectionHeader';

interface CollectionsSectionProps {
  section: HomepageSection;
  collections: Collection[];
  collectionsStatus: ResourceLoadStatus;
  onRetry: () => void;
  previewMode?: boolean;
}

export function CollectionsSection({
  section,
  collections,
  collectionsStatus,
  onRetry,
  previewMode = false,
}: CollectionsSectionProps) {
  const visibleCols = collections.filter((c) => c.visible);
  if (visibleCols.length > 0) {
    return (
      <CollectionSlider
        eyebrow={section.eyebrow || 'Curated Edits'}
        heading={section.heading || 'Explore Collections'}
        buttonText={section.buttonText || 'All collections'}
        buttonLink={section.buttonLink || '/collections'}
        previewMode={previewMode}
      />
    );
  }

  return (
    <section className="pt-5 pb-6 md:pt-6 md:pb-8">
      <div className="mz-container">
        <SectionHeader
          eyebrow={section.eyebrow || 'Curated Edits'}
          heading={section.heading || 'Explore Collections'}
          buttonText={section.buttonText || 'All collections'}
          buttonLink={section.buttonLink || '/collections'}
          previewMode={previewMode}
        />
        {collectionsStatus === 'loading' || collectionsStatus === 'idle' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <BannerSkeleton compact />
            <div className="hidden sm:block">
              <BannerSkeleton compact />
            </div>
            <div className="hidden lg:block">
              <BannerSkeleton compact />
            </div>
          </div>
        ) : collectionsStatus === 'error' ? (
          <SectionError
            message="Collections are temporarily unavailable."
            onRetry={onRetry}
          />
        ) : (
          <EmptyState
            title="No collections published yet"
            description="Curated collections published in Admin will appear here."
          />
        )}
      </div>
    </section>
  );
}
