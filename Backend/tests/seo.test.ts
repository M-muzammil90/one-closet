import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { Product } from '../src/models/Product.js';
import { Category } from '../src/models/Category.js';
import { Collection } from '../src/models/Collection.js';
import { buildRobotsTxt, buildSitemapEntries } from '../src/routes/seo.routes.js';

describe('SEO routes, sitemap, robots.txt, and crawler SSR', () => {
  beforeAll(async () => {
    await connectDb();
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    await Promise.all([
      Product.deleteMany({}),
      Category.deleteMany({}),
      Collection.deleteMany({}),
    ]);
  });

  it('buildRobotsTxt allows public crawling, blocks private routes, and sets canonical sitemap', () => {
    const txt = buildRobotsTxt('https://www.zavrenowears.com');
    expect(txt).toContain('User-agent: *');
    expect(txt).toContain('Allow: /');
    expect(txt).toContain('Disallow: /admin');
    expect(txt).toContain('Disallow: /checkout');
    expect(txt).toContain('Disallow: /api');
    expect(txt).toContain('Sitemap: https://www.zavrenowears.com/sitemap.xml');
  });

  it('GET /robots.txt returns 200 text/plain', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('Sitemap: https://www.zavrenowears.com/sitemap.xml');
  });

  it('buildSitemapEntries excludes draft/missing-status products, archived categories, hidden collections, and duplicates', () => {
    const entries = buildSitemapEntries('https://www.zavrenowears.com', {
      products: [
        { slug: 'active-tee', status: 'active', updatedAt: '2026-12-01T00:00:00Z' },
        { slug: 'active-tee', status: 'active', updatedAt: '2026-12-01T00:00:00Z' },
        { slug: 'draft-tee', status: 'draft' },
        { slug: 'no-status-tee' },
        { slug: 'BAD SLUG!', status: 'active' },
      ],
      categories: [
        { slug: 'menswear', active: true, archived: false },
        { slug: 'archived-cat', active: true, archived: true },
        { slug: 'inactive-cat', active: false },
      ],
      collections: [
        { slug: 'winter-edit', visible: true, active: true },
        { slug: 'hidden-edit', visible: false },
      ],
    });

    const locs = entries.map((e) => e.loc);
    expect(locs).toContain('https://www.zavrenowears.com/product/active-tee');
    expect(locs).toContain('https://www.zavrenowears.com/category/menswear');
    expect(locs).toContain('https://www.zavrenowears.com/collections/winter-edit');
    expect(locs).not.toContain('https://www.zavrenowears.com/product/draft-tee');
    expect(locs).not.toContain('https://www.zavrenowears.com/product/no-status-tee');
    expect(locs).not.toContain('https://www.zavrenowears.com/category/archived-cat');
    expect(locs).not.toContain('https://www.zavrenowears.com/category/inactive-cat');
    expect(locs).not.toContain('https://www.zavrenowears.com/collections/hidden-edit');
    expect(locs.filter((l) => l === 'https://www.zavrenowears.com/product/active-tee')).toHaveLength(1);
  });

  it('GET /sitemap.xml includes active records from MongoDB and excludes draft/archived/hidden records', async () => {
    const cat = await Category.create({ name: 'Shirts', slug: 'shirts', active: true, archived: false });
    await Category.create({ name: 'Old', slug: 'old-cat', active: true, archived: true });
    await Collection.create({ title: 'Core', slug: 'core-edit', visible: true });
    await Collection.create({ title: 'Hidden', slug: 'hidden-edit', visible: false });
    await Product.create({
      title: 'Heavyweight Tee',
      slug: 'heavyweight-tee',
      category: cat._id,
      price: 2500,
      status: 'active',
      variants: [{ size: 'M', color: 'Black', sku: 'HT-M', stock: 5 }],
    });
    await Product.create({
      title: 'Draft Tee',
      slug: 'draft-tee',
      category: cat._id,
      price: 2500,
      status: 'draft',
      variants: [{ size: 'M', color: 'Black', sku: 'DT-M', stock: 5 }],
    });

    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/xml/);
    expect(res.text).toContain('<loc>https://www.zavrenowears.com/product/heavyweight-tee</loc>');
    expect(res.text).toContain('<loc>https://www.zavrenowears.com/category/shirts</loc>');
    expect(res.text).toContain('<loc>https://www.zavrenowears.com/collections/core-edit</loc>');
    expect(res.text).not.toContain('draft-tee');
    expect(res.text).not.toContain('old-cat');
    expect(res.text).not.toContain('hidden-edit');
  });

  it('GET /api/v1/seo/render serves product metadata + JSON-LD for active products and 404 noindex for missing/draft products', async () => {
    const cat = await Category.create({ name: 'Hoodies', slug: 'hoodies', active: true });
    await Product.create({
      title: 'Olive Fleece Hoodie',
      slug: 'olive-fleece-hoodie',
      description: '420 GSM brushed cotton fleece hoodie.',
      category: cat._id,
      price: 4500,
      status: 'active',
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/hoodie.jpg', alt: 'Olive Hoodie' }],
      variants: [{ size: 'L', color: 'Olive', sku: 'OFH-L', stock: 3 }],
    });
    await Product.create({
      title: 'Hidden Draft Hoodie',
      slug: 'hidden-draft-hoodie',
      category: cat._id,
      price: 4500,
      status: 'draft',
      variants: [{ size: 'L', color: 'Black', sku: 'HDH-L', stock: 3 }],
    });

    const okRes = await request(app).get('/api/v1/seo/render?path=/product/olive-fleece-hoodie');
    expect(okRes.status).toBe(200);
    expect(okRes.text).toContain('<title>Olive Fleece Hoodie | ZAVRENO</title>');
    expect(okRes.text).toContain('<link rel="canonical" href="https://www.zavrenowears.com/product/olive-fleece-hoodie" />');
    expect(okRes.text).toContain('"@type":"Product"');
    expect(okRes.text).toContain('"price":4500');

    const draftRes = await request(app).get('/api/v1/seo/render?path=/product/hidden-draft-hoodie');
    expect(draftRes.status).toBe(404);
    expect(draftRes.text).toContain('noindex,nofollow');

    const cartRes = await request(app).get('/api/v1/seo/render?path=/checkout');
    expect(cartRes.status).toBe(200);
    expect(cartRes.text).toContain('noindex,nofollow');

    const traversalRes = await request(app).get('/api/v1/seo/render?path=/../../etc/passwd');
    expect(traversalRes.status).toBe(400);
    expect(traversalRes.text).toContain('noindex,nofollow');

    const externalRes = await request(app).get('/api/v1/seo/render?path=https://evil.example/phish');
    expect(externalRes.status).toBe(400);
    expect(externalRes.text).toContain('noindex,nofollow');

    const unknownRes = await request(app).get('/api/v1/seo/render?path=/nonexistent-route-xyz');
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.text).toContain('noindex,nofollow');
  });

  it('GET /api/v1/seo/render returns <meta name="robots" content="noindex,nofollow" /> for all private/transactional routes', async () => {
    const privateRoutes = [
      '/cart',
      '/checkout',
      '/order-confirmation',
      '/order-confirmation/abc123',
      '/account',
      '/wishlist',
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/track-order',
      '/admin',
    ];
    for (const route of privateRoutes) {
      const res = await request(app).get(`/api/v1/seo/render?path=${encodeURIComponent(route)}`);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<meta name="robots" content="noindex,nofollow" />');
      expect(res.text).not.toContain('<link rel="canonical"');
    }
  });

  it('regression: /product/zavreno-premium-black-oversized-t-shirt is indexable, strips utm params from canonical, and includes Product JSON-LD', async () => {
    const cat = await Category.create({ name: 'T-shirts', slug: 't-shirts', active: true });
    await Product.create({
      title: 'ZAVRENO Premium Black Oversized T-Shirt',
      slug: 'zavreno-premium-black-oversized-t-shirt',
      description: 'Heavyweight oversized black cotton tee.',
      category: cat._id,
      price: 1999,
      status: 'active',
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/black-tee.jpg', alt: 'Black Tee' }],
      variants: [{ size: 'M', color: 'Black', sku: 'MZV-P7-BLA-M', stock: 10 }],
    });

    const cleanRes = await request(app).get('/api/v1/seo/render?path=/product/zavreno-premium-black-oversized-t-shirt');
    expect(cleanRes.status).toBe(200);
    expect(cleanRes.text).toContain('<meta name="robots" content="index,follow,max-image-preview:large" />');
    expect(cleanRes.text).not.toContain('noindex');
    expect(cleanRes.text).toContain('<link rel="canonical" href="https://www.zavrenowears.com/product/zavreno-premium-black-oversized-t-shirt" />');
    expect(cleanRes.text).toContain('"@type":"Product"');

    const utmRes = await request(app).get('/api/v1/seo/render?path=' + encodeURIComponent('/product/zavreno-premium-black-oversized-t-shirt?utm_source=ig&fbclid=123'));
    expect(utmRes.status).toBe(200);
    expect(utmRes.text).toContain('<meta name="robots" content="index,follow,max-image-preview:large" />');
    expect(utmRes.text).toContain('<link rel="canonical" href="https://www.zavrenowears.com/product/zavreno-premium-black-oversized-t-shirt" />');
    expect(utmRes.text).not.toContain('utm_source');
  });

  it('GET /api/v1/seo/render?path=/, /shop, /men, /women, /collections include crawlable active links only', async () => {
    const activeCat = await Category.create({ name: 'T-shirts', slug: 't-shirts', active: true, archived: false });
    await Category.create({ name: 'Hidden Cat', slug: 'hidden-cat', active: true, archived: true });
    await Collection.create({ title: 'Winter Edit', slug: 'winter-edit', visible: true });
    await Collection.create({ title: 'Hidden Col', slug: 'hidden-col', visible: false });
    await Product.create({
      title: 'Men Oversized Tee',
      slug: 'men-oversized-tee',
      category: activeCat._id,
      department: 'men',
      price: 1999,
      status: 'active',
      variants: [{ size: 'M', color: 'Black', sku: 'MOT-M', stock: 5 }],
    });
    await Product.create({
      title: 'Women Shirt',
      slug: 'women-shirt',
      category: activeCat._id,
      department: 'women',
      price: 2499,
      status: 'active',
      variants: [{ size: 'S', color: 'White', sku: 'WS-S', stock: 5 }],
    });
    await Product.create({
      title: 'Unisex Hoodie',
      slug: 'unisex-hoodie',
      category: activeCat._id,
      department: 'unisex',
      price: 3499,
      status: 'active',
      variants: [{ size: 'L', color: 'Olive', sku: 'UH-L', stock: 5 }],
    });
    await Product.create({
      title: 'Draft Tee',
      slug: 'draft-tee-hidden',
      category: activeCat._id,
      department: 'men',
      price: 1999,
      status: 'draft',
      variants: [{ size: 'M', color: 'Black', sku: 'DT-M', stock: 5 }],
    });

    const homeRes = await request(app).get('/api/v1/seo/render?path=/');
    expect(homeRes.status).toBe(200);
    expect(homeRes.text).toContain('"@type":["Organization","OnlineStore"]');
    expect(homeRes.text).toContain('"@type":"WebSite"');
    expect(homeRes.text).toContain('<link rel="canonical" href="https://www.zavrenowears.com/" />');
    expect(homeRes.text).toContain('href="https://www.zavrenowears.com/category/t-shirts"');
    expect(homeRes.text).toContain('href="https://www.zavrenowears.com/collections/winter-edit"');
    expect(homeRes.text).toContain('href="https://www.zavrenowears.com/product/men-oversized-tee"');
    expect(homeRes.text).toContain('href="https://www.zavrenowears.com/product/women-shirt"');
    expect(homeRes.text).not.toContain('hidden-cat');
    expect(homeRes.text).not.toContain('hidden-col');
    expect(homeRes.text).not.toContain('draft-tee-hidden');

    const shopRes = await request(app).get('/api/v1/seo/render?path=/shop');
    expect(shopRes.status).toBe(200);
    expect(shopRes.text).toContain('href="https://www.zavrenowears.com/category/t-shirts"');
    expect(shopRes.text).toContain('href="https://www.zavrenowears.com/product/men-oversized-tee"');

    const menRes = await request(app).get('/api/v1/seo/render?path=/men');
    expect(menRes.status).toBe(200);
    expect(menRes.text).toContain('href="https://www.zavrenowears.com/product/men-oversized-tee"');
    expect(menRes.text).toContain('href="https://www.zavrenowears.com/product/unisex-hoodie"');
    expect(menRes.text).not.toContain('women-shirt');
    expect(menRes.text).not.toContain('draft-tee-hidden');

    const womenRes = await request(app).get('/api/v1/seo/render?path=/women');
    expect(womenRes.status).toBe(200);
    expect(womenRes.text).toContain('href="https://www.zavrenowears.com/product/women-shirt"');
    expect(womenRes.text).toContain('href="https://www.zavrenowears.com/product/unisex-hoodie"');
    expect(womenRes.text).not.toContain('men-oversized-tee');

    const colRes = await request(app).get('/api/v1/seo/render?path=/collections');
    expect(colRes.status).toBe(200);
    expect(colRes.text).toContain('href="https://www.zavrenowears.com/collections/winter-edit"');
    expect(colRes.text).toContain('href="https://www.zavrenowears.com/category/t-shirts"');
    expect(colRes.text).not.toContain('hidden-col');
  });

  it('handles MongoDB query failures gracefully without 500 or public caching', async () => {
    const prodSpy = vi.spyOn(Product, 'findOne').mockImplementationOnce((() => {
      throw new Error('DB query timeout');
    }) as any);
    const prodRes = await request(app).get('/api/v1/seo/render?path=/product/olive-fleece-hoodie');
    expect(prodRes.status).toBe(503);
    expect(prodRes.headers['cache-control']).toBe('no-store');
    expect(prodRes.text).toContain('noindex,nofollow');
    prodSpy.mockRestore();

    const catSpy = vi.spyOn(Category, 'findOne').mockImplementationOnce((() => {
      throw new Error('DB query timeout');
    }) as any);
    const catRes = await request(app).get('/api/v1/seo/render?path=/category/t-shirts');
    expect(catRes.status).toBe(503);
    expect(catRes.headers['cache-control']).toBe('no-store');
    expect(catRes.text).toContain('noindex,nofollow');
    catSpy.mockRestore();

    const colSpy = vi.spyOn(Collection, 'findOne').mockImplementationOnce((() => {
      throw new Error('DB query timeout');
    }) as any);
    const colRes = await request(app).get('/api/v1/seo/render?path=/collections/winter-edit');
    expect(colRes.status).toBe(503);
    expect(colRes.headers['cache-control']).toBe('no-store');
    expect(colRes.text).toContain('noindex,nofollow');
    colSpy.mockRestore();

    const listSpy = vi.spyOn(Product, 'find').mockImplementationOnce((() => {
      throw new Error('DB query timeout');
    }) as any);
    const homeRes = await request(app).get('/api/v1/seo/render?path=/');
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers['cache-control']).toBe('no-store');
    expect(homeRes.text).toContain('href="https://www.zavrenowears.com/shop"');
    listSpy.mockRestore();
  });
});
