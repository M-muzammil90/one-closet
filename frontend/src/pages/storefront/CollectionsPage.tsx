import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { getCollections } from '../../services/catalog.service';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { STUDIO_ASSETS } from '../../data/assets';

const BUTTON =
  'mt-6 inline-flex h-11 items-center rounded-full bg-[#20211d] px-6 text-sm font-medium text-white transition-colors hover:bg-[#3b4032]';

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

  const collections = items.filter((c: any) => c.visible !== false && c.active !== false);
  const base = seoSiteUrl || '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: 'Collections', item: `${base}/collections` },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: 'Collections',
        description: 'Explore curated contemporary clothing collections and seasonal edits.',
        url: `${base}/collections`,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: collections.length,
          itemListElement: collections.slice(0, 12).map((c: any, i: number) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: c.title || c.name,
            url: `${base}/collections/${c.slug}`,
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
        jsonLd={jsonLd}
      />

      <header className="mz-container pb-6 pt-6 sm:pb-10 sm:pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#77786f]">
          <Link to="/" className="hover:text-[#20211d]">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-[#20211d]">Collections</span>
        </nav>
        <div className="mt-6 border-b border-[#e8e5de] pb-6 sm:mt-10 sm:pb-8">
          <h1 className="font-display text-5xl font-medium leading-none tracking-[-.04em] text-[#20211d] sm:text-7xl">
            Collections
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#666760] sm:text-base sm:leading-7">
            Thoughtfully assembled edits for the way you dress. Find your next everyday uniform, all in one place.
          </p>
        </div>
      </header>

      <section className="mz-container pb-16 sm:pb-24">
        {loading ? (
          <PageLoader variant="panel" delayMs={80} label="Curating Collections" />
        ) : loadError ? (
          <Notice title="Collections couldn’t load" text="Please refresh the page to try again.">
            <button type="button" onClick={() => window.location.reload()} className={BUTTON}>
              Refresh page
            </button>
          </Notice>
        ) : collections.length === 0 ? (
          <Notice title="A new edit is on its way" text="Our collections will be here soon. Take a look around the shop in the meantime.">
            <Link to="/shop" className={BUTTON}>Explore the shop</Link>
          </Notice>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {collections.map((c: any) => (
              <CollectionCard key={c._id || c.id} collection={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children: any }) {
  return (
    <div className="rounded-lg bg-[#f5f4f0] px-6 py-16 text-center sm:py-24">
      <h2 className="font-display text-2xl text-[#20211d]">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#666760]">{text}</p>
      {children}
    </div>
  );
}

function CollectionCard({ collection: c }: { collection: any }) {
  const title = c.title || c.name;

  return (
    <Link
      to={`/collections/${c.slug}`}
      className="group relative isolate block aspect-[3/4] min-w-0 overflow-hidden rounded-2xl bg-[#eceae4] transition-shadow duration-300 hover:shadow-[0_18px_30px_-18px_rgba(32,33,29,.45)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626B55]"
    >
      <BrandImage
        src={c.image}
        fallbackSrc={STUDIO_ASSETS.womenEditorial}
        alt={title}
        preset={c.imagePreset ?? 'top'}
        className="absolute inset-0 -z-10 h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transform-none motion-reduce:transition-none"
      />

      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 sm:inset-x-3 sm:bottom-3 sm:p-3">
        <div className="min-w-0">
          <h2 className="line-clamp-2 break-words font-display text-sm font-medium leading-tight text-[#20211d] sm:text-lg">
            {title}
          </h2>
          {c.subtitle && <p className="mt-0.5 hidden truncate text-xs text-[#77786f] sm:block">{c.subtitle}</p>}
        </div>
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f1efe9] text-[#20211d] transition-colors duration-200 group-hover:bg-[#20211d] group-hover:text-white sm:h-9 sm:w-9"
        >
          <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </span>
      </div>
    </Link>
  );
}