import { Request, Response } from 'express';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Collection } from '../models/Collection.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { connectDb } from '../config/db.js';
import { computeProductPricing } from '../utils/pricing.js';

// Canonical storefront origin used for sitemap and robots.txt URLs.
// Staging deployments can override it with SEO_CANONICAL_URL.
const DEFAULT_CANONICAL_URL = 'https://www.zavrenowears.com';
const MAX_SITEMAP_URLS = 50000;
const BRAND_NAME = 'ZAVRENO';
const BRAND_ALT_NAME = 'Zavreno Wears';
const BRAND_DESCRIPTION =
  'ZAVRENO is a contemporary Pakistani clothing brand offering modern menswear, womenswear, premium essentials and everyday streetwear.';
const DEFAULT_OG_IMAGE = `${DEFAULT_CANONICAL_URL}/assets/brand/zavreno-logo-primary.png`;

function getBaseUrl(): string {
  const override = String(process.env.SEO_CANONICAL_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+$/i.test(override)) return override;
  return DEFAULT_CANONICAL_URL;
}

function esc(v: string) {
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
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

const STATIC_ROUTE_META: Record<string, { title: string; description: string; type?: string }> = {
  '/': {
    title: 'ZAVRENO – Official Pakistani Clothing Brand',
    description: BRAND_DESCRIPTION,
  },
  '/shop': {
    title: 'All Products | ZAVRENO',
    description: 'Explore the complete ZAVRENO clothing line across categories, colors, and sizes.',
  },
  '/men': {
    title: 'Men | ZAVRENO',
    description: 'Structured silhouettes, heavyweight jersey, and relaxed tailoring for men.',
  },
  '/women': {
    title: 'Women | ZAVRENO',
    description: 'Fluid tailoring, crisp shirting, and architectural everyday layers for women.',
  },
  '/collections': {
    title: 'Collections | ZAVRENO',
    description: 'Explore curated contemporary collections and seasonal wardrobe edits from ZAVRENO.',
  },
  '/fabrics': {
    title: 'Fabrics | ZAVRENO',
    description: 'Explore signature textile construction, fabric weights, and material craft at ZAVRENO.',
  },
  '/about': {
    title: 'About ZAVRENO | ZAVRENO',
    description: BRAND_DESCRIPTION,
  },
  '/contact': {
    title: 'Contact | ZAVRENO',
    description: 'Contact the ZAVRENO studio team for sizing assistance, order inquiries, or wholesale conversations.',
  },
  '/size-guide': {
    title: 'Size Guide | ZAVRENO',
    description: 'Flat garment measurements in centimeters and inches to help choose the right ZAVRENO fit.',
  },
  '/faq': {
    title: 'FAQ | ZAVRENO',
    description: 'Answers to common ZAVRENO questions about orders, delivery, Cash on Delivery, and returns.',
  },
  '/shipping-policy': {
    title: 'Shipping Policy | ZAVRENO',
    description: 'ZAVRENO shipping policy, delivery timelines, and Cash on Delivery information across Pakistan.',
  },
  '/returns': {
    title: 'Returns & Exchanges | ZAVRENO',
    description: 'ZAVRENO returns and exchanges policy for orders placed online.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | ZAVRENO',
    description: 'How ZAVRENO collects and uses personal information for orders, accounts, and support.',
  },
  '/terms': {
    title: 'Terms & Conditions | ZAVRENO',
    description: 'ZAVRENO terms and conditions for using our website and placing orders.',
  },
};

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
    if (c.active === false || c.archived === true) continue;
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
    if (c.visible === false || c.active === false) continue;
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
    if (p.status !== 'active') continue;
    const slug = cleanSlug(p.slug);
    if (!slug) continue;
    add({
      loc: `${base}/product/${slug}`,
      lastmod: toLastmod(p.updatedAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  return urls;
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

export function buildSitemapIndexXml(base: string, totalPages: number): string {
  const sitemaps = Array.from({ length: totalPages }, (_, idx) =>
    `  <sitemap><loc>${esc(`${base}/sitemap-${idx + 1}.xml`)}</loc></sitemap>`
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemaps,
    '</sitemapindex>',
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

export async function sitemapXml(req: Request, res: Response) {
  try {
    await connectDb();
    const [products, categories, collections] = await Promise.all([
      Product.find({ status: 'active', slug: { $exists: true, $ne: '' } })
        .select('slug status updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      Category.find({ active: true, archived: { $ne: true } as any })
        .select('slug active archived updatedAt')
        .sort({ displayOrder: 1 })
        .lean(),
      Collection.find({ visible: true, active: { $ne: false } as any })
        .select('slug visible active updatedAt')
        .sort({ displayOrder: 1 })
        .lean(),
    ]);

    const base = getBaseUrl();
    const entries = buildSitemapEntries(base, {
      products: products as any,
      categories: categories as any,
      collections: collections as any,
    });

    const pageParam = req.params?.page ? Number(req.params.page) : 0;
    const totalPages = Math.max(1, Math.ceil(entries.length / MAX_SITEMAP_URLS));

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');

    if (pageParam > 0) {
      if (!Number.isInteger(pageParam) || pageParam > totalPages) {
        return res.status(404).type('text/plain').send('Sitemap page not found.');
      }
      const slice = entries.slice((pageParam - 1) * MAX_SITEMAP_URLS, pageParam * MAX_SITEMAP_URLS);
      return res.status(200).send(buildSitemapXml(slice));
    }

    if (entries.length > MAX_SITEMAP_URLS) {
      return res.status(200).send(buildSitemapIndexXml(base, totalPages));
    }

    return res.status(200).send(buildSitemapXml(entries));
  } catch (error) {
    console.error('[seo] sitemap generation failed', (error as Error).message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).type('text/plain').send('Sitemap temporarily unavailable.');
  }
}

function toAbsoluteImageUrl(base: string, rawUrl?: unknown): string {
  const url = String(rawUrl ?? '').trim();
  if (!url) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return `${base}${url}`;
  return DEFAULT_OG_IMAGE;
}

function buildHtmlDocument(opts: {
  title: string;
  description: string;
  canonical?: string;
  image?: string;
  ogType?: string;
  noindex?: boolean;
  price?: { amount: number; currency: string };
  jsonLd?: Record<string, unknown>;
  bodyHtml: string;
}) {
  const image = opts.image || DEFAULT_OG_IMAGE;
  const robots = opts.noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large';
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `<title>${escHtml(opts.title)}</title>`,
    `<meta name="description" content="${escHtml(opts.description)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<meta property="og:site_name" content="${BRAND_NAME}" />`,
    `<meta property="og:locale" content="en_PK" />`,
    `<meta property="og:type" content="${escHtml(opts.ogType || 'website')}" />`,
    `<meta property="og:title" content="${escHtml(opts.title)}" />`,
    `<meta property="og:description" content="${escHtml(opts.description)}" />`,
    `<meta property="og:image" content="${escHtml(image)}" />`,
    ...(opts.ogType === 'product' && opts.price
      ? [
          `<meta property="product:price:amount" content="${escHtml(opts.price.amount)}" />`,
          `<meta property="product:price:currency" content="${escHtml(opts.price.currency)}" />`,
        ]
      : []),
    ...(opts.canonical
      ? [
          `<link rel="canonical" href="${escHtml(opts.canonical)}" />`,
          `<meta property="og:url" content="${escHtml(opts.canonical)}" />`,
        ]
      : []),
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escHtml(opts.title)}" />`,
    `<meta name="twitter:description" content="${escHtml(opts.description)}" />`,
    `<meta name="twitter:image" content="${escHtml(image)}" />`,
    ...(opts.jsonLd
      ? [`<script type="application/ld+json">${safeJsonLd(opts.jsonLd)}</script>`]
      : []),
    '</head>',
    '<body>',
    `<main>${opts.bodyHtml}</main>`,
    '</body>',
    '</html>',
  ].join('\n');
}

export async function renderSeoHtml(req: Request, res: Response) {
  const base = getBaseUrl();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (req.query.path !== undefined && typeof req.query.path !== 'string') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).send(
      buildHtmlDocument({
        title: `Invalid Request | ${BRAND_NAME}`,
        description: `Invalid page path on ${BRAND_NAME}.`,
        noindex: true,
        bodyHtml: `<h1>Invalid request</h1><a href="${base}/">Go Home</a>`,
      })
    );
  }

  const rawInput = String(req.query.path || '/').split(/[?#]/)[0].trim() || '/';
  if (
    rawInput.length > 300 ||
    rawInput.includes('..') ||
    rawInput.includes('\\') ||
    rawInput.includes('//') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawInput)
  ) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).send(
      buildHtmlDocument({
        title: `Invalid Request | ${BRAND_NAME}`,
        description: `Invalid page path on ${BRAND_NAME}.`,
        noindex: true,
        bodyHtml: `<h1>Invalid request</h1><a href="${base}/">Go Home</a>`,
      })
    );
  }

  const cleanPath = rawInput === '/' ? '/' : `/${rawInput.replace(/^\/+|\/+$/g, '')}`;

  if (PRIVATE_PATHS.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`))) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(
      buildHtmlDocument({
        title: `${BRAND_NAME}`,
        description: BRAND_DESCRIPTION,
        noindex: true,
        bodyHtml: `<h1>${BRAND_NAME}</h1><p>Private or transactional route.</p>`,
      })
    );
  }

  let dbAvailable = true;
  try {
    await connectDb();
  } catch {
    dbAvailable = false;
  }

  if (cleanPath.startsWith('/product/')) {
    if (!dbAvailable) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }
    const slug = cleanSlug(cleanPath.slice('/product/'.length));
    let product: any = null;
    try {
      product = slug
        ? await Product.findOne({ slug: decodeURIComponent(slug), status: 'active' })
            .populate('category', 'name slug')
            .lean()
        : null;
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }

    if (!product) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).send(
        buildHtmlDocument({
          title: `Product Not Found | ${BRAND_NAME}`,
          description: 'This garment is not currently available.',
          noindex: true,
          bodyHtml: `<h1>Product not found</h1><p>This garment is not currently available.</p><a href="${base}/shop">Return to Shop</a>`,
        })
      );
    }

    const pricing = computeProductPricing(product as any);
    const totalStock = Array.isArray((product as any).variants)
      ? (product as any).variants.reduce((sum: number, v: any) => sum + Number(v.stock || 0), 0)
      : Number((product as any).inventoryStock || 0);
    const primaryImage = toAbsoluteImageUrl(base, (product as any).images?.[0]?.url);
    const category = (product as any).category;
    const canonical = `${base}/product/${(product as any).slug}`;
    const rawTitle = String((product as any).seo?.title || (product as any).title).trim();
    const title = rawTitle.toLowerCase().includes(BRAND_NAME.toLowerCase())
      ? rawTitle
      : `${rawTitle} | ${BRAND_NAME}`;
    const description = String(
      (product as any).seo?.description || (product as any).description || `Shop ${(product as any).title} at ${BRAND_NAME}.`
    ).trim().slice(0, 160);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: (product as any).title,
          description,
          image: ((product as any).images || []).map((i: any) => toAbsoluteImageUrl(base, i?.url)),
          sku: (product as any).variants?.[0]?.sku || (product as any).sku || String((product as any)._id),
          brand: { '@type': 'Brand', name: BRAND_NAME },
          ...(category?.name ? { category: category.name } : {}),
          offers: {
            '@type': 'Offer',
            url: canonical,
            priceCurrency: 'PKR',
            price: pricing.finalPrice,
            availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
            ...(category?.slug
              ? [{ '@type': 'ListItem', position: 2, name: category.name, item: `${base}/category/${category.slug}` }]
              : [{ '@type': 'ListItem', position: 2, name: 'Shop', item: `${base}/shop` }]),
            { '@type': 'ListItem', position: 3, name: (product as any).title, item: canonical },
          ],
        },
      ],
    };

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    return res.status(200).send(
      buildHtmlDocument({
        title,
        description,
        canonical,
        image: primaryImage,
        ogType: 'product',
        price: { amount: pricing.finalPrice, currency: 'PKR' },
        jsonLd,
        bodyHtml: `<h1>${escHtml((product as any).title)}</h1><p>${escHtml(description)}</p><p>PKR ${pricing.finalPrice}</p><img src="${escHtml(primaryImage)}" alt="${escHtml((product as any).title)}" /><nav><a href="${base}/shop">Shop</a>${category?.slug ? ` | <a href="${base}/category/${escHtml(category.slug)}">${escHtml(category.name)}</a>` : ''}</nav>`,
      })
    );
  }

  if (cleanPath.startsWith('/category/')) {
    if (!dbAvailable) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }
    const slug = cleanSlug(cleanPath.slice('/category/'.length));
    let category: any = null;
    let products: any[] = [];
    try {
      category = slug
        ? await Category.findOne({ slug: decodeURIComponent(slug), active: true, archived: { $ne: true } as any }).lean()
        : null;
      if (category) {
        products = await Product.find({ category: (category as any)._id, status: 'active' })
          .select('title slug')
          .limit(12)
          .lean();
      }
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }

    if (!category) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).send(
        buildHtmlDocument({
          title: `Category Not Found | ${BRAND_NAME}`,
          description: 'This category is not currently available.',
          noindex: true,
          bodyHtml: `<h1>Category not found</h1><a href="${base}/shop">Return to Shop</a>`,
        })
      );
    }

    const canonical = `${base}/category/${(category as any).slug}`;
    const title = `${(category as any).name} | ${BRAND_NAME}`;
    const description = String((category as any).description || `Explore ${(category as any).name} at ${BRAND_NAME}.`).slice(0, 160);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
            { '@type': 'ListItem', position: 2, name: (category as any).name, item: canonical },
          ],
        },
        {
          '@type': 'CollectionPage',
          name: (category as any).name,
          description,
          url: canonical,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: products.length,
            itemListElement: products.map((p: any, idx: number) => ({
              '@type': 'ListItem',
              position: idx + 1,
              name: p.title,
              url: `${base}/product/${p.slug}`,
            })),
          },
        },
      ],
    };

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    return res.status(200).send(
      buildHtmlDocument({
        title,
        description,
        canonical,
        image: (category as any).image || DEFAULT_OG_IMAGE,
        jsonLd,
        bodyHtml: `<h1>${escHtml((category as any).name)}</h1><p>${escHtml(description)}</p><ul>${products.map((p: any) => `<li><a href="${base}/product/${escHtml(p.slug)}">${escHtml(p.title)}</a></li>`).join('')}</ul>`,
      })
    );
  }

  if (cleanPath.startsWith('/collections/')) {
    if (!dbAvailable) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }
    const slug = cleanSlug(cleanPath.slice('/collections/'.length));
    let collection: any = null;
    try {
      collection = slug
        ? await Collection.findOne({ slug: decodeURIComponent(slug), visible: true, active: { $ne: false } as any }).lean()
        : null;
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send(
        buildHtmlDocument({
          title: `Temporarily Unavailable | ${BRAND_NAME}`,
          description: BRAND_DESCRIPTION,
          noindex: true,
          bodyHtml: `<h1>Temporarily unavailable</h1><p>Please try again shortly.</p>`,
        })
      );
    }

    if (!collection) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).send(
        buildHtmlDocument({
          title: `Collection Not Found | ${BRAND_NAME}`,
          description: 'This collection is not currently available.',
          noindex: true,
          bodyHtml: `<h1>Collection not found</h1><a href="${base}/collections">View Collections</a>`,
        })
      );
    }

    const canonical = `${base}/collections/${(collection as any).slug}`;
    const title = `${(collection as any).title} | ${BRAND_NAME}`;
    const description = String((collection as any).description || `Explore the ${(collection as any).title} collection at ${BRAND_NAME}.`).slice(0, 160);

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    return res.status(200).send(
      buildHtmlDocument({
        title,
        description,
        canonical,
        image: (collection as any).image || DEFAULT_OG_IMAGE,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: (collection as any).title,
          description,
          url: canonical,
        },
        bodyHtml: `<h1>${escHtml((collection as any).title)}</h1><p>${escHtml(description)}</p>`,
      })
    );
  }

  const staticMeta = STATIC_ROUTE_META[cleanPath];
  if (!staticMeta) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send(
      buildHtmlDocument({
        title: `Page Not Found | ${BRAND_NAME}`,
        description: `The page you requested could not be found on ${BRAND_NAME}.`,
        noindex: true,
        bodyHtml: `<h1>Page not found</h1><a href="${base}/">Go Home</a>`,
      })
    );
  }

  const canonical = `${base}${cleanPath}`;
  let jsonLd: Record<string, unknown> | undefined;

  if (cleanPath === '/') {
    const settings = await CmsSettings.findOne().lean().catch(() => null);
    jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': ['Organization', 'OnlineStore'],
          '@id': `${base}/#organization`,
          name: BRAND_NAME,
          alternateName: BRAND_ALT_NAME,
          url: `${base}/`,
          logo: DEFAULT_OG_IMAGE,
          image: DEFAULT_OG_IMAGE,
          ...((settings as any)?.contactEmail ? { email: (settings as any).contactEmail } : {}),
          ...((settings as any)?.contactPhone ? { telephone: (settings as any).contactPhone } : {}),
        },
        {
          '@type': 'WebSite',
          '@id': `${base}/#website`,
          name: BRAND_NAME,
          alternateName: BRAND_ALT_NAME,
          url: `${base}/`,
          publisher: { '@id': `${base}/#organization` },
          inLanguage: 'en-PK',
          potentialAction: {
            '@type': 'SearchAction',
            target: { '@type': 'EntryPoint', urlTemplate: `${base}/shop?q={search_term_string}` },
            'query-input': 'required name=search_term_string',
          },
        },
      ],
    };
  } else {
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
        { '@type': 'ListItem', position: 2, name: staticMeta.title.replace(` | ${BRAND_NAME}`, ''), item: canonical },
      ],
    };
  }

  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');

  let bodyLinksHtml =
    `<nav>` +
    `<a href="${base}/shop">Shop</a> | ` +
    `<a href="${base}/men">Men</a> | ` +
    `<a href="${base}/women">Women</a> | ` +
    `<a href="${base}/collections">Collections</a> | ` +
    `<a href="${base}/fabrics">Fabrics</a> | ` +
    `<a href="${base}/about">About</a> | ` +
    `<a href="${base}/size-guide">Size Guide</a> | ` +
    `<a href="${base}/faq">FAQ</a> | ` +
    `<a href="${base}/contact">Contact</a>` +
    `</nav>`;

  if (dbAvailable && ['/', '/shop', '/men', '/women', '/collections'].includes(cleanPath)) {
    const productFilter: Record<string, any> = { status: 'active', slug: { $exists: true, $ne: '' } };
    if (cleanPath === '/men') productFilter.department = { $in: ['men', 'unisex'] };
    if (cleanPath === '/women') productFilter.department = { $in: ['women', 'unisex'] };

    try {
      const [categories, collections, products] = await Promise.all([
        Category.find({ active: true, archived: { $ne: true } as any })
          .select('name slug')
          .sort({ displayOrder: 1 })
          .lean(),
        Collection.find({ visible: true, active: { $ne: false } as any })
          .select('title slug')
          .sort({ displayOrder: 1 })
          .lean(),
        Product.find(productFilter)
          .select('title slug')
          .sort({ featured: -1, displayOrder: 1, updatedAt: -1 })
          .limit(50)
          .lean(),
      ]);

      const catLinks = (categories as any[])
        .map((c) => cleanSlug(c.slug) && `<li><a href="${base}/category/${cleanSlug(c.slug)}">${escHtml(c.name)}</a></li>`)
        .filter(Boolean)
        .join('');
      const colLinks = (collections as any[])
        .map((c) => cleanSlug(c.slug) && `<li><a href="${base}/collections/${cleanSlug(c.slug)}">${escHtml(c.title)}</a></li>`)
        .filter(Boolean)
        .join('');
      const prodLinks = (products as any[])
        .map((p) => cleanSlug(p.slug) && `<li><a href="${base}/product/${cleanSlug(p.slug)}">${escHtml(p.title)}</a></li>`)
        .filter(Boolean)
        .join('');

      if (catLinks) bodyLinksHtml += `<section><h2>Categories</h2><ul>${catLinks}</ul></section>`;
      if (colLinks) bodyLinksHtml += `<section><h2>Collections</h2><ul>${colLinks}</ul></section>`;
      if (prodLinks) bodyLinksHtml += `<section><h2>Products</h2><ul>${prodLinks}</ul></section>`;
    } catch {
      res.setHeader('Cache-Control', 'no-store');
    }
  }

  return res.status(200).send(
    buildHtmlDocument({
      title: staticMeta.title,
      description: staticMeta.description,
      canonical,
      jsonLd,
      bodyHtml: `<h1>${escHtml(staticMeta.title.replace(` | ${BRAND_NAME}`, ''))}</h1><p>${escHtml(staticMeta.description)}</p>${bodyLinksHtml}`,
    })
  );
}
