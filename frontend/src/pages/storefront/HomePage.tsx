import { HomepageRenderer } from '../../components/storefront/HomepageRenderer';
import { Seo } from '../../components/common/Seo';

export function HomePage() {
  return (
    <>
      <Seo
        title="Contemporary Clothing & Modern Streetwear"
        description="Shop MUZAVE contemporary menswear and womenswear. Premium everyday essentials, clean silhouettes, and Cash on Delivery across Pakistan."
        canonicalPath="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Organization', name: 'MUZAVE', url: 'https://muzave.com', logo: 'https://muzave.com/assets/muzave-logo.png' },
            { '@type': 'WebSite', name: 'MUZAVE', url: 'https://muzave.com' }
          ]
        }}
      />
      <HomepageRenderer />
    </>
  );
}
