import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { getCollections } from '../../services/catalog.service';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { cn } from '../../utils/format';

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
      <header className="mz-container flex flex-col gap-3 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
        <h1 className="font-display text-4xl font-medium tracking-tight text-[#1F1F1F] lg:text-5xl">Collections</h1>
        <p className="max-w-sm text-sm leading-6 text-[#6B6B6B] sm:text-right">
          Seasonal stories and coordinated wardrobe capsules curated in the studio.
        </p>
      </header>

      <section className="pb-12 sm:pb-20">
        <div className="mz-container">
          {loading ? (
            <PageLoader variant="panel" delayMs={80} label="Curating Collections" />
          ) : items.length === 0 ? (
            <div className="rounded-3xl bg-[#F7F7F7] p-12 text-center text-sm text-[#6B6B6B]">
              No collections are available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:gap-4">
              {visibleCollections.map((c: any, i: number) => {
                // Desktop rows: 7+5, phir 5+7. Aakhri akela card poori width.
                const alone = i === visibleCollections.length - 1 && i % 2 === 0;
                const large = i % 4 === 0 || i % 4 === 3;
                return (
                  <Link
                    key={c._id || c.id}
                    to={`/collections/${c.slug}`}
                    className={cn(
                      'group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-[#1F1F1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1F1F] lg:aspect-auto lg:h-[560px]',
                      alone ? 'sm:col-span-2 sm:aspect-[16/9] lg:col-span-12' : large ? 'lg:col-span-7' : 'lg:col-span-5'
                    )}
                  >
                    <div className="absolute inset-0">
                      <BrandImage
                        src={c.image}
                        alt={c.title || c.name}
                        preset={c.imagePreset ?? 'top'}
                        className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white lg:p-8">
                      <h2 className="break-words font-display text-2xl font-medium lg:text-4xl">{c.title || c.name}</h2>
                      {(c.subtitle || c.description) && (
                        <p className="mt-1.5 line-clamp-2 max-w-md text-sm text-white/80">{c.subtitle || c.description}</p>
                      )}
                      <span className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#1F1F1F] transition-colors group-hover:bg-[#1F1F1F] group-hover:text-white">
                        Shop collection
                        <ArrowUpRight className="h-3.5 w-3.5" />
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