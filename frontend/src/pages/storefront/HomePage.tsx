import { HomepageRenderer } from '../../components/storefront/HomepageRenderer';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';

export function HomePage() {
  const settings = useCmsStore((s) => s.settings);
  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const baseUrl = seoSiteUrl || 'https://www.zavrenowears.com';

  return (
    <>
      <Seo
        title="Contemporary Clothing & Modern Streetwear"
        description={`Shop ${brandName} contemporary menswear and womenswear. Premium everyday essentials, clean silhouettes, and Cash on Delivery across Pakistan.`}
        canonicalPath="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              name: brandName,
              url: baseUrl,
              logo: `${baseUrl}/assets/brand/zavreno-logo-primary.png`,
              ...(settings.contactEmail ? { email: settings.contactEmail } : {}),
              ...(settings.contactPhone ? { telephone: settings.contactPhone } : {}),
            },
            {
              '@type': 'WebSite',
              name: brandName,
              url: baseUrl,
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
