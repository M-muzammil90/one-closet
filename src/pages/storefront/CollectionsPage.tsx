import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCatalogStore } from '../../store/useCatalogStore';

export function CollectionsPage() {
  const collections = useCatalogStore((s) => s.collections);
  const products = useCatalogStore((s) => s.products);

  const visible = collections
    .filter((c) => c.visible)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="bg-white">
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-12">
        <div className="mz-container">
          <nav aria-label="Breadcrumb" className="text-xs text-[#666663]">
            <Link to="/" className="hover:text-[#171717]">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-[#171717]">Collections</span>
          </nav>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-[-0.015em] text-[#171717] md:text-4xl">
            Collections
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#444441]">
            Focused seasonal edits and tonal studies curated around fabric weight and everyday
            versatility.
          </p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container">
          {visible.length === 0 ? (
            <div className="border border-[#E8E8E5] py-16 text-center">
              <p className="text-sm text-[#666663]">No visible collections right now.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
              {visible.map((col) => {
                const count = col.productIds.filter((id) =>
                  products.some((p) => p.id === id && p.status === 'active')
                ).length;
                return (
                  <Link
                    key={col.id}
                    to={`/collections/${col.slug}`}
                    className="group flex flex-col border border-[#E8E8E5] bg-white transition-colors hover:border-[#171717]"
                  >
                    <div className="aspect-[16/11] overflow-hidden bg-[#F5F5F2]">
                      <BrandImage
                        src={col.image}
                        alt={col.title}
                        preset={col.imagePreset ?? 'center'}
                        className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <p className="text-xs text-[#626B55]">
                          {col.subtitle} · {count} {count === 1 ? 'piece' : 'pieces'}
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-medium text-[#171717]">
                          {col.title}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[#444441]">
                          {col.description}
                        </p>
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] group-hover:underline underline-offset-4">
                        Explore edit
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
