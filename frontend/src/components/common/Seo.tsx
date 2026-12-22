import { useEffect } from 'react';
import { useCmsStore } from '../../store/useCmsStore';

type SeoProps = {
  title: string;
  description: string;
  canonicalPath?: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
};

const DEFAULT_SITE_NAME = 'ZEVRANO';
const rawConfiguredUrl = String(import.meta.env.VITE_SITE_URL || '').trim();
const configuredSiteUrl =
  rawConfiguredUrl && !/YOUR-|example\.com/i.test(rawConfiguredUrl) ? rawConfiguredUrl : '';
const SITE_URL = (
  configuredSiteUrl || (typeof window === 'undefined' ? '' : window.location.origin)
).replace(/\/+$/, '');
const DEFAULT_IMAGE = SITE_URL
  ? `${SITE_URL}/assets/brand/zavreno-logo-primary.png`
  : '/assets/brand/zavreno-logo-primary.png';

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
  jsonLd,
}: SeoProps) {
  const storeBrandName = useCmsStore((s) => s.settings.brandName);
  const siteName = (storeBrandName || DEFAULT_SITE_NAME).trim();
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const cleanTitle = title.trim();
    const fullTitle =
      cleanTitle.toLowerCase().includes(siteName.toLowerCase()) ||
      cleanTitle.toLowerCase().includes(DEFAULT_SITE_NAME.toLowerCase())
        ? cleanTitle
        : `${cleanTitle} | ${siteName}`;
    const canonical =
      canonicalPath && SITE_URL
        ? `${SITE_URL}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`
        : undefined;
    const ogImage = image || DEFAULT_IMAGE;

    document.title = fullTitle;
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large',
    });
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: siteName });
    upsertMeta('meta[property="og:type"]', {
      property: 'og:type',
      content: type === 'product' ? 'product' : type,
    });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImage });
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
