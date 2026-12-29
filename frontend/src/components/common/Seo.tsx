import { useEffect } from 'react';
import { useCmsStore } from '../../store/useCmsStore';
import { OFFICIAL_LOGO_URL, PUBLIC_BRAND_NAME, publicBrandName } from '../../utils/brand';

type SeoProps = {
  title: string;
  description: string;
  canonicalPath?: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  noindex?: boolean;
  price?: { amount: number; currency: string };
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
};

const DEFAULT_SITE_NAME = PUBLIC_BRAND_NAME;
const CANONICAL_SITE_URL = 'https://www.zavrenowears.com';
const rawConfiguredUrl = String(import.meta.env.VITE_SITE_URL || '')
  .trim()
  .replace(/\/+$/, '');
// Normalize apex/legacy values to the canonical www origin so preview
// deployments and builds never emit conflicting canonical URLs.
const configuredSiteUrl =
  rawConfiguredUrl && /^https:\/\/(www\.)?zavrenowears\.com$/i.test(rawConfiguredUrl)
    ? CANONICAL_SITE_URL
    : '';
const SITE_URL = (configuredSiteUrl || CANONICAL_SITE_URL).replace(/\/+$/, '');
const DEFAULT_IMAGE = OFFICIAL_LOGO_URL;

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
}

function upsertLink(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
}

export function Seo({
  title,
  description,
  canonicalPath,
  image,
  type = 'website',
  noindex,
  price,
  jsonLd,
}: SeoProps) {
  const storeBrandName = useCmsStore((s) => s.settings.brandName);
  const siteName = publicBrandName(storeBrandName || DEFAULT_SITE_NAME);
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const cleanTitle = title.trim();
    const fullTitle =
      cleanTitle.toLowerCase().includes(siteName.toLowerCase()) ||
      cleanTitle.toLowerCase().includes(DEFAULT_SITE_NAME.toLowerCase())
        ? cleanTitle
        : `${cleanTitle} | ${siteName}`;
    const rawPath = (canonicalPath || '').split(/[?#]/)[0].trim();
    const cleanCanonicalPath =
      rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '');
    const canonical =
      cleanCanonicalPath && SITE_URL
        ? `${SITE_URL}${cleanCanonicalPath.startsWith('/') ? cleanCanonicalPath : `/${cleanCanonicalPath}`}`
        : undefined;
    const ogImage = image || DEFAULT_IMAGE;

    document.title = fullTitle;
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large',
    });
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: siteName });
    upsertMeta('meta[property="og:locale"]', { property: 'og:locale', content: 'en_PK' });
    upsertMeta('meta[property="og:type"]', {
      property: 'og:type',
      content: type === 'product' ? 'product' : type,
    });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImage });
    if (type === 'product' && price && Number.isFinite(price.amount)) {
      upsertMeta('meta[property="product:price:amount"]', {
        property: 'product:price:amount',
        content: String(price.amount),
      });
      upsertMeta('meta[property="product:price:currency"]', {
        property: 'product:price:currency',
        content: price.currency || 'PKR',
      });
    } else {
      document.head.querySelector('meta[property="product:price:amount"]')?.remove();
      document.head.querySelector('meta[property="product:price:currency"]')?.remove();
    }
    if (canonical) {
      upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
      upsertLink('link[rel="canonical"]', { rel: 'canonical', href: canonical });
    } else {
      document.head.querySelector('meta[property="og:url"]')?.remove();
      document.head.querySelector('link[rel="canonical"]')?.remove();
    }
    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: 'summary_large_image',
    });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description,
    });
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImage });

    const id = 'mz-jsonld';
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    if (serializedJsonLd) {
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.text = serializedJsonLd;
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById(id);
      if (s) s.remove();
    };
  }, [title, description, canonicalPath, image, type, noindex, serializedJsonLd, siteName]);

  return null;
}

export const seoSiteUrl = SITE_URL;
export const seoSiteName = DEFAULT_SITE_NAME;
