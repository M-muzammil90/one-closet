import { Link } from 'react-router-dom';
import type { Category, HomepageSection, Product } from '../../../types';
import type { ResourceLoadStatus } from '../../../utils/loadingState';
import { BrandImage } from '../../common/BrandImage';
import { EmptyState, SectionError } from '../../common/RecoveryUI';
import { CategoryGridSkeleton } from '../../common/Skeletons';
import { PageLoader } from '../../common/ZevranoLoader';
import { CategorySlider } from '../CategorySlider';
import { STATIC_DEPARTMENT_LINKS } from './homepageDefaults';
import { SectionHeader } from './SectionHeader';

interface CategorySectionProps {
  section: HomepageSection;
  categories: Category[];
  activeProducts: Product[];
  categoriesStatus: ResourceLoadStatus;
  onRetry: () => void;
  previewMode?: boolean;
}

export function CategorySection({
  section,
  categories,
  activeProducts,
  categoriesStatus,
  onRetry,
  previewMode = false,
}: CategorySectionProps) {
  const visibleCats =
    section.categoryIds && section.categoryIds.length > 0
      ? section.categoryIds
          .map((id) =>
            categories.find((c) => c.id === id && c.enabled && !c.archived)
          )
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      : categories
          .filter((c) => c.enabled && !c.archived && c.showOnHomepage)
          .sort((a, b) => a.displayOrder - b.displayOrder);

  if (visibleCats.length > 0) {
    return (
      <CategorySlider
        categories={visibleCats}
        products={activeProducts}
        eyebrow={section.eyebrow || 'Departments'}
        heading={section.heading ?? 'Shop by Category'}
        subheading={section.subheading}
        buttonText={section.buttonText ?? 'Browse all'}
        buttonLink={section.buttonLink ?? '/shop'}
        previewMode={previewMode}
      />
    );
  }

  return (
    <section className="mz-section bg-white">
      <div className="mz-container">
        <SectionHeader
          eyebrow={section.eyebrow || 'Departments'}
          heading={section.heading ?? 'Shop by Category'}
          subheading={section.subheading}
          buttonText={section.buttonText ?? 'Browse all'}
          buttonLink={section.buttonLink ?? '/shop'}
          previewMode={previewMode}
        />
        {categoriesStatus === 'loading' || categoriesStatus === 'idle' ? (
          <div className="space-y-4">
            <PageLoader variant="inline" delayMs={0} label="Loading Categories…" />
            <CategoryGridSkeleton count={4} />
          </div>
        ) : categoriesStatus === 'empty' ? (
          <EmptyState
            title="No categories published yet"
            description="Categories enabled in Admin will appear in this showcase."
            action={
              <Link
                to={previewMode ? '#' : '/shop'}
                className="inline-flex h-10 items-center rounded-full bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#333333]"
              >
                Explore Shop
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            <SectionError
              message="Dynamic categories are temporarily unavailable. Explore our core departments below."
              onRetry={onRetry}
            />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {STATIC_DEPARTMENT_LINKS.map((dept) => (
                <Link
                  key={dept.id}
                  to={previewMode ? '#' : dept.link}
                  className="group relative block transition-transform duration-300 hover:-translate-y-1"
                >
                  <div className="overflow-hidden rounded-xl border border-[#171717]/15 bg-[#171717]">
                    <div className="aspect-[3/4] overflow-hidden bg-[#F6F2EB]">
                      <BrandImage
                        src={dept.image}
                        alt={dept.title}
                        preset="top"
                        fit="contain"
                        className="transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="bg-[#171717] px-3 py-3 text-center">
                      <h3 className="truncate font-display text-xs font-semibold uppercase tracking-[0.1em] text-white">
                        {dept.title}
                      </h3>
                      <p className="mt-0.5 text-[10px] text-white/65">{dept.subtitle}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
