/**
 * Generates frontend/public/sitemap.xml from the live public catalog API.
 *
 * Runs automatically before `vite build` so the deployed static sitemap
 * contains current active products, public categories and visible collections
 * without hardcoding any product URLs. Works with the existing backend API
 * (`/api/v1/products`, `/api/v1/categories`, `/api/v1/collections`) and never
 * includes private, admin or unpublished routes.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SITE_URL = 'https://www.zavrenowears.com';
const DEFAULT_API_URL = 'https://www.zavrenowears.com/api/v1';
const MAX_URLS = 50000;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_PRODUCT_PAGES = 100;

/** Indexable public storefront routes (mirrors src/App.tsx and backend seo.routes.ts). */
const PUBLIC_STATIC_PATHS = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/men', changefreq: 'weekly', priority: '0.8' },
  { path: '/women', changefreq: 'weekly', priority: '0.8' },
  { path: '/collections', changefreq: 'weekly', priority: '0.8' },
  { path: '/fabrics', changefreq: 'weekly', priority: '0.7' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  { path: '/size-guide', changefreq: 'monthly', priority: '0.6' },
  { path: '/faq', changefreq: 'monthly', priority: '0.5' },
  { path: '/shipping-policy', changefreq: 'monthly', priority: '0.4' },
  { path: '/returns', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy-policy', changefreq: 'monthly', priority: '0.4' },
  { path: '/terms', changefreq: 'monthly', priority: '0.4' },
];

function arg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((a) => a.startsWith(prefix));
  return match ? match.slice(prefix.length) : '';
}

function resolveSiteUrl() {
  const override = String(arg('site') || process.env.SEO_CANONICAL_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+$/i.test(override)) return override;

  const configured = String(process.env.VITE_SITE_URL || process.env.SITE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  // Normalize apex/legacy values to the canonical www origin.
  if (/^https:\/\/(www\.)?zavrenowears\.com$/i.test(configured)) {
    return DEFAULT_SITE_URL;
  }
  return DEFAULT_SITE_URL;
}

function normalizeApiBase(raw) {
  let base = String(raw || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  if (/\/api\/v1$/i.test(base)) return base;
  if (/\/api$/i.test(base)) return `${base}/v1`;
  return `${base}/api/v1`;
}

function resolveApiUrl() {
  const fromArg = normalizeApiBase(arg('api') || process.env.SITEMAP_API_URL || '');
  if (fromArg) return fromArg;

  const fromEnv = normalizeApiBase(process.env.VITE_API_URL || '');
  if (fromEnv && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(fromEnv)) {
    return fromEnv;
  }
  return DEFAULT_API_URL;
}

function esc(v) {
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanSlug(value) {
  const slug = String(value ?? '').trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return '';
  return encodeURIComponent(slug);
}

function toLastmod(value) {
  if (!value) return undefined;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

function buildEntries(base, { products = [], categories = [], collections = [] } = {}) {
  const seen = new Set();
  const urls = [];
  const add = (entry) => {
    if (seen.has(entry.loc)) return;
    seen.add(entry.loc);
    urls.push(entry);
  };

  for (const item of PUBLIC_STATIC_PATHS) {
    add({
      loc: `${base}${item.path}`,
      changefreq: item.changefreq,
      priority: item.priority,
    });
  }

  for (const category of categories) {
    if (category.active === false || category.archived === true) continue;
    const slug = cleanSlug(category.slug);
    if (!slug) continue;
    add({
      loc: `${base}/category/${slug}`,
      lastmod: toLastmod(category.updatedAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  for (const collection of collections) {
    if (collection.visible === false || collection.active === false) continue;
    const slug = cleanSlug(collection.slug);
    if (!slug) continue;
    add({
      loc: `${base}/collections/${slug}`,
      lastmod: toLastmod(collection.updatedAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  for (const product of products) {
    if (product.status !== 'active') continue;
    const slug = cleanSlug(product.slug);
    if (!slug) continue;
    add({
      loc: `${base}/product/${slug}`,
      lastmod: toLastmod(product.updatedAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  return urls.slice(0, MAX_URLS);
}

function buildSitemapXml(entries) {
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

async function getJson(url, retries = 1) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      const body = await response.json();
      if (body && body.ok === false) throw new Error(`API error for ${url}`);
      return body?.data ?? body;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function fetchCatalog(apiUrl) {
  const [products, categories, collections] = await Promise.all([
    (async () => {
      const all = [];
      for (let page = 1; page <= MAX_PRODUCT_PAGES; page += 1) {
        const data = await getJson(`${apiUrl}/products?limit=200&page=${page}`);
        const items = Array.isArray(data?.items) ? data.items : [];
        all.push(...items);
        const totalPages = Number(data?.pages) || 1;
        if (page >= totalPages || items.length === 0) break;
      }
      return all;
    })(),
    getJson(`${apiUrl}/categories`).then((data) =>
      Array.isArray(data?.items) ? data.items : []
    ),
    getJson(`${apiUrl}/collections`).then((data) =>
      Array.isArray(data?.items) ? data.items : []
    ),
  ]);
  return { products, categories, collections };
}

function isValidExistingSitemap(filePath, base) {
  if (!existsSync(filePath)) return false;
  const content = readFileSync(filePath, 'utf8');
  return (
    content.startsWith('<?xml') &&
    content.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">') &&
    content.includes(`<loc>${base}/`) &&
    !/https?:\/\/(www\.)?(zevrano|zavreno)\.com/i.test(content)
  );
}

function writeAtomic(filePath, content) {
  const temp = `${filePath}.tmp`;
  writeFileSync(temp, content, 'utf8');
  renameSync(temp, filePath);
}

async function main() {
  if (String(process.env.SKIP_SITEMAP_GEN || '') === 'true') {
    console.log('[seo] SKIP_SITEMAP_GEN=true; leaving public/sitemap.xml unchanged.');
    return;
  }

  const base = resolveSiteUrl();
  const apiUrl = resolveApiUrl();
  const outputPath = resolve(ROOT, arg('out') || 'public/sitemap.xml');

  try {
    const catalog = await fetchCatalog(apiUrl);
    const entries = buildEntries(base, catalog);
    const xml = buildSitemapXml(entries);
    writeAtomic(outputPath, xml);
    console.log(
      `[seo] Generated sitemap.xml with ${entries.length} URLs ` +
        `(${catalog.products.length} products, ${catalog.categories.length} categories, ` +
        `${catalog.collections.length} collections) from ${apiUrl}`
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (String(process.env.STRICT_SITEMAP || '') === 'true') {
      console.error(`[seo] STRICT_SITEMAP=true and catalog fetch from ${apiUrl} failed: ${reason}`);
      process.exitCode = 1;
      return;
    }
    if (isValidExistingSitemap(outputPath, base)) {
      console.warn(
        `[seo] Could not refresh sitemap from ${apiUrl} (${reason}); keeping existing valid sitemap.xml.`
      );
      return;
    }
    // Never leave an invalid or stale sitemap in the production output.
    const fallback = buildSitemapXml(buildEntries(base));
    writeAtomic(outputPath, fallback);
    console.warn(
      `[seo] Could not reach ${apiUrl} (${reason}); wrote a valid static-only sitemap.xml.`
    );
  }
}

main().catch((error) => {
  console.error('[seo] Unexpected sitemap generation error:', error);
  process.exitCode = 1;
});
