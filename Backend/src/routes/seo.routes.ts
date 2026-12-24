import { Request, Response } from 'express';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Collection } from '../models/Collection.js';
import { env } from '../config/env.js';

function getBaseUrl(req?: Request) {
  const first = env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean)[0];
  const candidate = first && !/localhost/i.test(first) ? first : (req?.headers['x-forwarded-host'] ? `https://${req.headers['x-forwarded-host']}` : first || 'https://zavreno.com');
  return candidate.replace(/\/+$/, '').replace(/[\r\n]/g, '');
}

function esc(v: string) {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const PUBLIC_STATIC_PATHS = [
  '/', '/shop', '/men', '/women', '/collections', '/fabrics',
  '/about', '/contact', '/size-guide', '/faq',
  '/shipping-policy', '/returns', '/privacy-policy', '/terms',
];

const PRIVATE_PATHS = [
  '/admin', '/account', '/cart', '/checkout', '/order-confirmation',
  '/wishlist', '/login', '/register', '/forgot-password',
  '/reset-password', '/track-order', '/api',
];

export function robotsTxt(req: Request, res: Response) {
  const base = getBaseUrl(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  return res.status(200).send(body);
}

export async function sitemapXml(req: Request, res: Response) {
  const base = getBaseUrl(req);
  try {
    const [products, categories, collections] = await Promise.all([
      Product.find({ status: 'active' }).select('slug updatedAt').lean(),
      Category.find({ active: true, archived: { $ne: true } as any }).select('slug updatedAt').lean(),
      Collection.find({ visible: true, active: { $ne: false } as any }).select('slug updatedAt').lean(),
    ]);

    const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
      ...PUBLIC_STATIC_PATHS.map((p) => ({
        loc: `${base}${p}`,
        changefreq: p === '/' || p === '/shop' ? 'daily' : 'weekly',
        priority: p === '/' ? '1.0' : p === '/shop' ? '0.9' : '0.6',
      })),
      ...categories.map((c: any) => ({
        loc: `${base}/category/${encodeURIComponent(c.slug)}`,
        lastmod: c.updatedAt ? new Date(c.updatedAt).toISOString().slice(0, 10) : undefined,
        changefreq: 'weekly',
        priority: '0.7',
      })),
      ...collections.map((c: any) => ({
        loc: `${base}/collections/${encodeURIComponent(c.slug)}`,
        lastmod: c.updatedAt ? new Date(c.updatedAt).toISOString().slice(0, 10) : undefined,
        changefreq: 'weekly',
        priority: '0.7',
      })),
      ...products.map((p: any) => ({
        loc: `${base}/product/${encodeURIComponent(p.slug)}`,
        lastmod: p.updatedAt ? new Date(p.updatedAt).toISOString().slice(0, 10) : undefined,
        changefreq: 'weekly',
        priority: '0.8',
      })),
    ];

    const body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`),
      '</urlset>',
      '',
    ].join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    return res.status(200).send(body);
  } catch (error) {
    console.error('[seo] sitemap generation failed', (error as Error).message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).type('text/plain').send('Sitemap temporarily unavailable.');
  }
}

