/**
 * Verifies SEO artifacts on a deployed origin (default: canonical domain) or
 * against local frontend/public files when --local is passed.
 *
 * Checks:
 *  - /robots.txt returns 200, allows crawling, blocks private routes, references canonical sitemap
 *  - /sitemap.xml returns 200, is well-formed XML, uses canonical https://www.zavrenowears.com URLs
 *  - No private/admin/checkout/cart/login URLs, no duplicate URLs, no legacy domains
 *  - Every /product/<slug> in the sitemap resolves to a live active product via the public API
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CANONICAL_ORIGIN = 'https://www.zavrenowears.com';
const FORBIDDEN_PREFIXES = [
  '/admin', '/account', '/cart', '/checkout', '/order-confirmation',
  '/wishlist', '/login', '/register', '/forgot-password',
  '/reset-password', '/track-order', '/api',
];

function arg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((a) => a.startsWith(prefix));
  return match ? match.slice(prefix.length) : '';
}

const local = process.argv.includes('--local');
const origin = (arg('origin') || CANONICAL_ORIGIN).replace(/\/+$/, '');

async function fetchText(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  return { status: res.status, contentType: res.headers.get('content-type') || '', body: await res.text() };
}

function checkXmlWellFormed(xml) {
  const errors = [];
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push('Missing or invalid XML declaration');
  }
  const open = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
  const close = '</urlset>';
  if (!xml.includes(open) || !xml.trimEnd().endsWith(close)) {
    errors.push('Invalid urlset root element');
  }
  const body = xml.slice(xml.indexOf(open) + open.length, xml.lastIndexOf(close));
  const urlMatches = [...body.matchAll(/^  <url>(.*)<\/url>$/gm)];
  if (urlMatches.length === 0) errors.push('No <url> entries found');
  for (const m of urlMatches) {
    const content = m[1];
    if (!/^<loc>[^<]+<\/loc>(<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>)?<changefreq>[a-z]+<\/changefreq><priority>\d\.\d<\/priority>$/.test(content)) {
      errors.push(`Malformed <url> entry: ${content.slice(0, 120)}`);
    }
  }
  // Unescaped ampersands would make XML invalid.
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml)) {
    errors.push('Unescaped ampersand in XML');
  }
  return { errors, locs: urlMatches.map((m) => m[1].match(/^<loc>([^<]+)<\/loc>/)[1].replaceAll('&amp;', '&')) };
}

function checkRobots(robotsText) {
  const errors = [];
  const lines = robotsText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.includes('User-agent: *')) errors.push('Missing "User-agent: *"');
  if (!lines.includes('Allow: /')) errors.push('Missing "Allow: /"');
  for (const p of FORBIDDEN_PREFIXES) {
    if (!lines.includes(`Disallow: ${p}`)) errors.push(`Missing "Disallow: ${p}"`);
  }
  if (!lines.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`)) {
    errors.push('Missing canonical Sitemap directive');
  }
  if (/https?:\/\/(www\.)?(zevrano|zavreno)\.com/i.test(robotsText)) {
    errors.push('Legacy domain found in robots.txt');
  }
  return errors;
}

function checkLocs(locs) {
  const errors = [];
  const seen = new Set();
  for (const loc of locs) {
    let url;
    try { url = new URL(loc); } catch { errors.push(`Invalid URL: ${loc}`); continue; }
    if (url.origin !== CANONICAL_ORIGIN) errors.push(`Non-canonical origin: ${loc}`);
    if (seen.has(loc)) errors.push(`Duplicate URL: ${loc}`);
    seen.add(loc);
    if (FORBIDDEN_PREFIXES.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) {
      errors.push(`Private route in sitemap: ${loc}`);
    }
    if (/zevrano\.com|zavreno\.com/i.test(loc)) errors.push(`Legacy domain in sitemap: ${loc}`);
  }
  return { errors, productPaths: locs.map((l) => new URL(l).pathname).filter((p) => p.startsWith('/product/')) };
}

async function checkProductPaths(productPaths) {
  const errors = [];
  for (const path of productPaths) {
    const slug = decodeURIComponent(path.slice('/product/'.length));
    // SPA route check on the canonical storefront (Vercel catch-all / Hostinger fallback)
    const pageUrl = `${CANONICAL_ORIGIN}${path}`;
    try {
      const page = await fetchText(pageUrl);
      if (page.status !== 200) errors.push(`Product page ${pageUrl} returned HTTP ${page.status}`);
    } catch (e) {
      errors.push(`Product page ${pageUrl} failed: ${e.message}`);
    }
    // Public API check: confirms an active product actually exists
    const apiUrl = `${origin}/api/v1/products/${encodeURIComponent(slug)}`;
    try {
      const api = await fetchText(apiUrl);
      if (api.status !== 200) errors.push(`Product API ${apiUrl} returned HTTP ${api.status}`);
    } catch (e) {
      errors.push(`Product API ${apiUrl} failed: ${e.message}`);
    }
  }
  return errors;
}

async function main() {
  let robotsText;
  let sitemapText;

  if (local) {
    robotsText = readFileSync(resolve(ROOT, 'public/robots.txt'), 'utf8');
    sitemapText = readFileSync(resolve(ROOT, 'public/sitemap.xml'), 'utf8');
  } else {
    const [robots, sitemap] = await Promise.all([
      fetchText(`${origin}/robots.txt`),
      fetchText(`${origin}/sitemap.xml`),
    ]);
    if (robots.status !== 200) throw new Error(`/robots.txt returned HTTP ${robots.status}`);
    if (sitemap.status !== 200) throw new Error(`/sitemap.xml returned HTTP ${sitemap.status}`);
    if (!/text\/plain/i.test(robots.contentType)) throw new Error(`/robots.txt content-type: ${robots.contentType}`);
    if (!/xml/i.test(sitemap.contentType)) throw new Error(`/sitemap.xml content-type: ${sitemap.contentType}`);
    robotsText = robots.body;
    sitemapText = sitemap.body;
  }

  const xmlCheck = checkXmlWellFormed(sitemapText);
  const errors = [
    ...checkRobots(robotsText),
    ...xmlCheck.errors,
  ];
  const { locs } = xmlCheck;
  const locCheck = checkLocs(locs);
  errors.push(...locCheck.errors);

  if (!local) {
    errors.push(...await checkProductPaths(locCheck.productPaths));

    // Verify crawler SSR HTML metadata on live origin
    const browserHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    };
    const browserHome = await fetchText(`${origin}/`, browserHeaders);
    if (browserHome.status !== 200 || !browserHome.body.includes('<div id="root">')) {
      errors.push('Normal browser check failed on /: missing React SPA #root');
    }
    const crawlerHeaders = {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    };
    const inspectionHeaders = {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0)',
    };
    for (const [label, hdrs] of [['Googlebot-Smartphone', crawlerHeaders], ['Google-InspectionTool', inspectionHeaders]]) {
      const homeHtml = await fetchText(`${origin}/`, hdrs);
      if (homeHtml.status !== 200 || !/<link rel="canonical" href="https:\/\/www\.zavrenowears\.com\/"/.test(homeHtml.body)) {
        errors.push(`${label} SSR check failed on /: missing canonical or non-200 status`);
      }
      if (!/<meta\s+name="robots"\s+content="index,follow/i.test(homeHtml.body)) {
        errors.push(`${label} SSR check failed on /: missing index,follow robots directive`);
      }
      if (!homeHtml.body.includes('Organization') || !homeHtml.body.includes('WebSite')) {
        errors.push(`${label} SSR check failed on /: missing Organization or WebSite JSON-LD`);
      }
      if (!/href="https:\/\/www\.zavrenowears\.com\/category\/[^"]+"/.test(homeHtml.body) || !/href="https:\/\/www\.zavrenowears\.com\/product\/[^"]+"/.test(homeHtml.body)) {
        errors.push(`${label} SSR check failed on /: missing category or product anchor hrefs`);
      }
    }

    // Post-deployment apex-to-www redirect check (enforced when --post-deploy is passed)
    if (process.argv.includes('--post-deploy')) {
      const apexRes = await fetch('https://zavrenowears.com/shop?ref=seo', {
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });
      const loc = apexRes.headers.get('location') || '';
      if (![301, 308].includes(apexRes.status) || !loc.startsWith('https://www.zavrenowears.com/shop?ref=seo')) {
        errors.push(`Apex redirect check failed: status=${apexRes.status}, location="${loc}"`);
      }
    }
    const cartHtml = await fetchText(`${origin}/cart`, crawlerHeaders);
    if (!/content="noindex,nofollow"/i.test(cartHtml.body)) {
      errors.push('Crawler SSR check failed on /cart: missing noindex,nofollow');
    }

    const targetProductPath = locCheck.productPaths.includes('/product/zavreno-premium-black-oversized-t-shirt')
      ? '/product/zavreno-premium-black-oversized-t-shirt'
      : locCheck.productPaths[0];
    if (targetProductPath) {
      for (const [label, hdrs] of [['Googlebot', crawlerHeaders], ['Google-InspectionTool', inspectionHeaders]]) {
        const prodRes = await fetchText(`${origin}${targetProductPath}`, hdrs);
        if (prodRes.status !== 200) {
          errors.push(`${label} check failed on ${targetProductPath}: HTTP ${prodRes.status}`);
        }
        if (/noindex/i.test(prodRes.body)) {
          errors.push(`${label} check failed on ${targetProductPath}: unexpected noindex directive`);
        }
        if (!prodRes.body.includes(`<link rel="canonical" href="${CANONICAL_ORIGIN}${targetProductPath}"`)) {
          errors.push(`${label} check failed on ${targetProductPath}: missing or wrong canonical`);
        }
        if (!prodRes.body.includes('"@type":"Product"')) {
          errors.push(`${label} check failed on ${targetProductPath}: missing Product JSON-LD`);
        }
      }
    }

    const llms = await fetchText(`${origin}/llms.txt`);
    if (llms.status !== 200 || !llms.body.includes('https://www.zavrenowears.com')) {
      errors.push(`/llms.txt check failed (status ${llms.status})`);
    }
  } else {
    const llmsPath = resolve(ROOT, 'public/llms.txt');
    if (!existsSync(llmsPath)) {
      errors.push('Missing public/llms.txt');
    }
    const distDir = resolve(ROOT, 'dist');
    if (existsSync(distDir)) {
      if (existsSync(resolve(distDir, 'index.html'))) {
        errors.push('dist/index.html must not exist (must be renamed to dist/app.html so Vercel "/" crawler rewrite runs)');
      }
      if (!existsSync(resolve(distDir, 'app.html'))) {
        errors.push('Missing dist/app.html SPA shell');
      }
      const cartDistPath = resolve(distDir, 'cart/index.html');
      if (!existsSync(cartDistPath) || !/content="noindex,nofollow"/i.test(readFileSync(cartDistPath, 'utf8'))) {
        errors.push('Missing or invalid dist/cart/index.html noindex,nofollow shell');
      }
    }
  }

  console.log(`Checked ${locs.length} sitemap URLs (${locCheck.productPaths.length} product URLs) against ${local ? 'local public/' : origin}`);
  if (errors.length > 0) {
    console.error('SEO verification failed:\n - ' + errors.join('\n - '));
    process.exitCode = 1;
  } else {
    console.log('SEO verification passed.');
  }
}

main().catch((error) => {
  console.error('SEO verification error:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
