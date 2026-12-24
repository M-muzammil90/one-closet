import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { getCollections } from '../../services/catalog.service';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { cn } from '../../utils/format';
import { STUDIO_ASSETS } from '../../data/assets';

export function CollectionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    let active = true;
    getCollections()
      .then((result: any) => { if (active) setItems(Array.isArray(result) ? result : []); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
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
      <header className="relative overflow-hidden border-b border-[#e8e5de] bg-[#f5f4f0]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-36 h-[26rem] w-[26rem] rounded-full border border-[#dcd9d0] sm:-right-10 sm:-top-48 sm:h-[34rem] sm:w-[34rem]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-20 h-[19rem] w-[19rem] rounded-full border border-[#e4e1d9] sm:right-12 sm:-top-28 sm:h-[25rem] sm:w-[25rem]" />
        <div className="mz-container relative py-10 sm:py-14 lg:py-[4.5rem]">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
            <div>
              <p className="mb-4 text-[10px] font-semibold uppercase tracking-[.22em] text-[#686d5c] sm:text-[11px]">The ZEVRANO wardrobe</p>
              <h1 className="font-display text-[2.75rem] font-medium leading-[.94] tracking-[-.045em] text-[#20211d] sm:text-6xl lg:text-[4.5rem]">Collections<span className="text-[#7a806b]">.</span></h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[#666760] sm:mt-5 sm:text-base sm:leading-7">
                Thoughtfully assembled edits for the way you dress. Find your next everyday uniform, all in one place.
              </p>
            </div>
            <div className="flex items-center gap-3 border-t border-[#dcd9d0] pt-4 sm:min-w-44 sm:justify-end sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <span className="font-display text-3xl tracking-tight text-[#20211d] sm:text-4xl">{String(visibleCollections.length).padStart(2, '0')}</span>
              <span className="max-w-16 text-[10px] font-medium uppercase leading-4 tracking-[.13em] text-[#77786f]">Curated edits</span>
            </div>
          </div>
          <div className="mt-8 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[.12em] text-[#77786f] sm:mt-10">
            <Link to="/" className="transition-colors hover:text-[#20211d]">Home</Link>
            <span aria-hidden="true" className="text-[#aaa99f]">/</span>
            <span aria-current="page" className="text-[#20211d]">Collections</span>
          </div>
        </div>
      </header>

      <section className="pb-14 pt-6 sm:pb-20 sm:pt-9">
        <div className="mz-container">
          {loading ? (
            <PageLoader variant="panel" delayMs={80} label="Curating Collections" />
          ) : loadError ? (
            <div className="rounded-3xl border border-[#e8e5de] bg-[#f7f6f2] px-6 py-14 text-center sm:py-20">
              <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#77786f]">A moment, please</p>
              <h2 className="mt-3 font-display text-2xl text-[#20211d]">Collections couldn&apos;t load</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#77786f]">Please refresh the page to try again.</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[#20211d] px-5 text-xs font-medium text-white transition-colors hover:bg-[#3b4032]">
                Refresh page <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : visibleCollections.length === 0 ? (
            <div className="rounded-3xl border border-[#e8e5de] bg-[#f7f6f2] px-6 py-14 text-center sm:py-20">
              <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#77786f]">Coming together</p>
              <h2 className="mt-3 font-display text-2xl text-[#20211d]">A new edit is on its way</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#77786f]">Our curated collections will be here soon. Take a look around the shop in the meantime.</p>
              <Link to="/shop" className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[#20211d] px-5 text-xs font-medium text-white transition-colors hover:bg-[#3b4032]">
                Explore the shop <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-12 lg:gap-4">
              {visibleCollections.map((c: any, i: number) => {
                // Desktop rows: 7+5, phir 5+7. Aakhri akela card poori width.
                const alone = i === visibleCollections.length - 1 && i % 2 === 0;
                const large = i % 4 === 0 || i % 4 === 3;
                return (
                  <Link
                    key={c._id || c.id}
                    to={`/collections/${c.slug}`}
                    className={cn(
                      'group relative isolate block aspect-[4/5] overflow-hidden rounded-xl bg-[#24251f] shadow-[0_16px_38px_-30px_rgba(25,26,22,.55)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626B55] sm:rounded-[1.4rem] lg:aspect-auto lg:h-[500px]',
                      alone ? 'sm:col-span-2 sm:aspect-[16/9] lg:col-span-12' : large ? 'lg:col-span-7' : 'lg:col-span-5'
                    )}
                  >
                    <BrandImage
                      src={c.image}
                      fallbackSrc={STUDIO_ASSETS.womenEditorial}
                      alt={c.title || c.name}
                      preset={c.imagePreset ?? 'top'}
                      className="absolute inset-0 -z-20 h-full w-full transition-transform duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045] motion-reduce:transition-none"
                    />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#11120f]/90 via-[#11120f]/15 to-[#11120f]/10 transition-colors duration-500 group-hover:from-[#11120f]/95" />
                    <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 text-white/80 sm:p-5 lg:p-7">
                      <span className="rounded-full border border-white/30 bg-black/10 px-2.5 py-1 text-[8px] font-medium uppercase tracking-[.14em] backdrop-blur-sm sm:px-3 sm:py-1.5 sm:text-[9px] sm:tracking-[.18em]">Curated edit</span>
                      <span className="font-display text-[10px] tracking-[.12em] sm:text-xs sm:tracking-[.16em]">{String(i + 1).padStart(2, '0')} <span className="text-white/55">/ {String(visibleCollections.length).padStart(2, '0')}</span></span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-5 lg:p-8">
                      <div className="max-w-xl">
                        {c.subtitle && <p className="mb-1.5 line-clamp-1 text-[8px] font-semibold uppercase tracking-[.12em] text-white/70 sm:mb-2 sm:text-[10px] sm:tracking-[.18em]">{c.subtitle}</p>}
                        <h2 className="break-words font-display text-[1.2rem] font-medium leading-[1.02] tracking-[-.025em] min-[400px]:text-[1.4rem] sm:text-3xl lg:text-4xl">{c.title || c.name}</h2>
                        {c.description && (
                          <p className="mt-2 hidden line-clamp-2 max-w-md text-xs leading-5 text-white/75 sm:mt-3 sm:block sm:text-sm sm:leading-6">{c.description}</p>
                      )}
                        <span className="mt-3 inline-flex min-h-8 items-center gap-2 rounded-full bg-[#f4f2eb] px-3 text-[8px] font-semibold uppercase tracking-[.06em] text-[#20211d] transition-all duration-200 group-hover:bg-white sm:mt-5 sm:min-h-10 sm:gap-5 sm:px-5 sm:text-[10px] sm:tracking-[.09em]">
                          Explore collection
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#25271f] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-6 sm:w-6">
                            <ArrowUpRight className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          </span>
                        </span>
                      </div>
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
