import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { getCollections } from '../../services/catalog.service';
import { Seo, seoSiteUrl } from '../../components/common/Seo';

export function CollectionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { getCollections().then((r:any)=>setItems(Array.isArray(r)?r:[])).catch(()=>setItems([])).finally(()=>setLoading(false)); }, []);
  const visibleCollections = items.filter((c: any) => c.visible !== false && c.active !== false);
  const collectionsJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
          { '@type': 'ListItem', position: 2, name: 'Collections', item: seoSiteUrl ? `${seoSiteUrl}/collections` : '/collections' },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: 'Collections',
        description: 'Explore curated contemporary clothing collections and seasonal edits.',
        url: seoSiteUrl ? `${seoSiteUrl}/collections` : '/collections',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: visibleCollections.length,
          itemListElement: visibleCollections.slice(0, 12).map((c: any, idx: number) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: c.title || c.name,
            url: seoSiteUrl ? `${seoSiteUrl}/collections/${c.slug}` : `/collections/${c.slug}`,
          })),
        },
      },
    ],
  };

  return (
    <div className="bg-white">
      <Seo
        title="Collections"
        description="Explore curated contemporary collections and seasonal wardrobe edits."
        canonicalPath="/collections"
        jsonLd={collectionsJsonLd}
      />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Curated Edits</p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#171717] md:text-4xl">Collections</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#666663]">Seasonal stories and coordinated wardrobe capsules curated in the studio.</p>
        </div>
      </section>
      <section className="mz-section">
        <div className="mz-container">
          {loading ? (
            <PageLoader variant="panel" delayMs={80} label="Curating Collections" />
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-10 text-center text-sm text-[#666663]">
              No collections are available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.filter((c:any)=>c.visible!==false && c.active!==false).map((c:any)=>(
                <Link
                  key={c._id||c.id}
                  to={`/collections/${c.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#ECECE7] bg-white p-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D4D6CE] hover:shadow-[0_12px_28px_-14px_rgba(23,23,23,0.14)]"
                >
                  <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F5F5F2]">
                    <BrandImage src={c.image} alt={c.title||c.name} preset={c.imagePreset ?? 'top'} className="transition-transform duration-500 group-hover:scale-[1.03]" />
                  </div>
                  <div className="flex items-start justify-between gap-3 px-2.5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-medium text-[#171717]">{c.title||c.name}</p>
                      {(c.subtitle||c.description) && <p className="mt-1 line-clamp-2 text-xs text-[#666663]">{c.subtitle||c.description}</p>}
                    </div>
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E8E8E5] text-[#171717] transition-colors group-hover:border-[#171717] group-hover:bg-[#171717] group-hover:text-white">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
