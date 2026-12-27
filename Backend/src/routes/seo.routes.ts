import { Request, Response } from 'express';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Collection } from '../models/Collection.js';
import { connectDb } from '../config/db.js';

// Canonical storefront origin used for sitemap and robots.txt URLs.
// Hostinger / staging deployments can override it with SEO_CANONICAL_URL.
const DEFAULT_CANONICAL_URL = 'https://www.zavrenowears.com';
const MAX_SITEMAP_URLS = 50000;

function getBaseUrl(): string {
  const override = String(process.env.SEO_CANONICAL_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+$/i.test(override)) return override;
  return DEFAULT_CANONICAL_URL;
}

function esc(v: string) {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanSlug(value: unknown): string {
  const slug = String(value ?? '').trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return '';
  return encodeURIComponent(slug);
}

function toLastmod(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq: string;
  priority: string;
};

// Indexable public storefront routes (mirrors frontend/src/App.tsx).
const PUBLIC_STATIC_PATHS = [
  '/', '/shop', '/men', '/women', '/collections', '/fabrics',
  '/about', '/contact', '/size-guide', '/faq',
  '/shipping-policy', '/returns', '/privacy-policy', '/terms',
];

// Private, account, transactional and API routes must never be indexed.
const PRIVATE_PATHS = [
  '/admin', '/account', '/cart', '/checkout', '/order-confirmation',
  '/wishlist', '/login', '/register', '/forgot-password',
  '/reset-password', '/track-order', '/api',
];

export function buildSitemapEntries(
  base: string,
  data: {
    products?: Array<Record<string, any>>;
    categories?: Array<Record<string, any>>;
    collections?: Array<Record<string, any>>;
  }
): SitemapEntry[] {
  const seen = new Set<string>();
  const urls: SitemapEntry[] = [];

  const add = (entry: SitemapEntry) => {
    if (seen.has(entry.loc)) return;
    seen.add(entry.loc);
    urls.push(entry);
  };

  for (const p of PUBLIC_STATIC_PATHS) {
    add({
      loc: `${base}${p}`,
      changefreq: p === '/' || p === '/shop' ? 'daily' : 'weekly',
      priority: p === '/' ? '1.0' : p === '/shop' ? '0.9' : p === '/collections' ? '0.8' : '0.6',
    });
  }

  for (const c of data.categories || []) {
    const slug = cleanSlug(c.slug);
    if (!slug) continue;
    add({
      loc: `${base}/category/${slug}`,
      lastmod: toLastmod(c.updatedAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  for (const c of data.collections || []) {
    const slug = cleanSlug(c.slug);
    if (!slug) continue;
    add({
      loc: `${base}/collections/${slug}`,
      lastmod: toLastmod(c.updatedAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  for (const p of data.products || []) {
    // Only published, active products with a valid slug are indexable.
    if (p.status && p.status !== 'active') continue;
    const slug = cleanSlug(p.slug);
    if (!slug) continue;
    add({
      loc: `${base}/product/${slug}`,
      lastmod: toLastmod(p.updatedAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  return urls.slice(0, MAX_SITEMAP_URLS);
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (u) =>
        `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(base: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export function robotsTxt(_req: Request, res: Response) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  return res.status(200).send(buildRobotsTxt(getBaseUrl()));
}

export async function sitemapXml(_req: Request, res: Response) {
  try {
    await connectDb();
    const [products, categories, collections] = await Promise.all([
      Product.find({ status: 'active', slug: { $exists: true, $ne: '' } })
        .select('slug status updatedAt')
        .lean(),
      Category.find({ active: true, archived: { $ne: true } as any })
        .select('slug updatedAt')
        .lean(),
      Collection.find({ visible: true, active: { $ne: false } as any })
        .select('slug updatedAt')
        .lean(),
    ]);

    const entries = buildSitemapEntries(getBaseUrl(), {
      products: products as any,
      categories: categories as any,
      collections: collections as any,
    });

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    return res.status(200).send(buildSitemapXml(entries));
  } catch (error) {
    console.error('[seo] sitemap generation failed', (error as Error).message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).type('text/plain').send('Sitemap temporarily unavailable.');
  }
}
