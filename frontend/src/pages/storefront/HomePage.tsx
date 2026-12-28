import { HomepageRenderer } from '../../components/storefront/HomepageRenderer';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';
import {
  BRAND_DESCRIPTION,
  CANONICAL_SITE_URL,
  HOMEPAGE_SEO_TITLE,
  OFFICIAL_LOGO_URL,
  PUBLIC_BRAND_ALTERNATE_NAME,
  PUBLIC_BRAND_NAME,
  getGenuineSocialProfiles,
} from '../../utils/brand';

export function HomePage() {
  const settings = useCmsStore((s) => s.settings);
  const baseUrl = seoSiteUrl || CANONICAL_SITE_URL;
  const orgId = `${baseUrl}/#organization`;
  const sameAs = getGenuineSocialProfiles(settings);

  return (
    <>
      <Seo
        title={HOMEPAGE_SEO_TITLE}
        description={BRAND_DESCRIPTION}
        canonicalPath="/"
        image={OFFICIAL_LOGO_URL}
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': ['Organization', 'OnlineStore'],
              '@id': orgId,
              name: PUBLIC_BRAND_NAME,
              alternateName: PUBLIC_BRAND_ALTERNATE_NAME,
              url: `${baseUrl}/`,
              logo: OFFICIAL_LOGO_URL,
              image: OFFICIAL_LOGO_URL,
              ...(settings.contactEmail ? { email: settings.contactEmail } : {}),
              ...(settings.contactPhone ? { telephone: settings.contactPhone } : {}),
              ...(sameAs.length > 0 ? { sameAs } : {}),
            },
            {
              '@type': 'WebSite',
              '@id': `${baseUrl}/#website`,
              name: PUBLIC_BRAND_NAME,
              alternateName: PUBLIC_BRAND_ALTERNATE_NAME,
              url: `${baseUrl}/`,
              publisher: { '@id': orgId },
              inLanguage: 'en-PK',
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${baseUrl}/shop?q={search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            },
          ],
        }}
      />
      <HomepageRenderer />
    </>
  );
}
