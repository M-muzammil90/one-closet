import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import {defineConfig} from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_SITEMAP_PATHS = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/men', changefreq: 'weekly', priority: '0.8' },
  { path: '/women', changefreq: 'weekly', priority: '0.8' },
  { path: '/collections', changefreq: 'weekly', priority: '0.8' },
  { path: '/fabrics', changefreq: 'weekly', priority: '0.7' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/size-guide', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  { path: '/faq', changefreq: 'monthly', priority: '0.5' },
  { path: '/shipping-policy', changefreq: 'monthly', priority: '0.4' },
  { path: '/returns', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy-policy', changefreq: 'monthly', priority: '0.4' },
  { path: '/terms', changefreq: 'monthly', priority: '0.4' },
];

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds, and stamps dynamic robots.txt/sitemap.xml origin.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        transformIndexHtml(html: string) {
          const rawSite = String(process.env.VITE_SITE_URL || '')
            .trim()
            .replace(/\/+$/, '');
          const origin = rawSite && !/YOUR-|example\.com/i.test(rawSite) ? rawSite : 'https://zevrano.com';
          return html
            .replaceAll('https://zevrano.com/assets/brand/zavreno-logo-primary.png', `${origin}/assets/brand/zavreno-logo-primary.png`)
            .replaceAll('content="https://zevrano.com/"', `content="${origin}/"`);
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(configDir, 'dist');
          const srcAssets = path.resolve(configDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const rawSite = String(
            process.env.VITE_SITE_URL ||
              (process.env.VERCEL_PROJECT_PRODUCTION_URL
                ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
                : '')
          )
            .trim()
            .replace(/\/+$/, '');
          if (fs.existsSync(distDir) && rawSite && !/YOUR-|example\.com/i.test(rawSite)) {
            const sitemap = [
              '<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
              ...PUBLIC_SITEMAP_PATHS.map(
                (entry) =>
                  `  <url><loc>${rawSite}${entry.path}</loc><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`
              ),
              '</urlset>',
              '',
            ].join('\n');
            fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap);

            const robots = [
              'User-agent: *',
              'Allow: /',
              'Disallow: /admin',
              'Disallow: /account',
              'Disallow: /cart',
              'Disallow: /checkout',
              'Disallow: /order-confirmation',
              'Disallow: /wishlist',
              'Disallow: /login',
              'Disallow: /register',
              'Disallow: /forgot-password',
              'Disallow: /reset-password',
              'Disallow: /track-order',
              'Disallow: /api',
              '',
              `Sitemap: ${rawSite}/sitemap.xml`,
              '',
            ].join('\n');
            fs.writeFileSync(path.join(distDir, 'robots.txt'), robots);
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 550,
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/react-router')) {
              return 'vendor-react';
            }
            if (id.includes('/recharts/') || id.includes('/d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('/zod/') || id.includes('/react-hook-form/') || id.includes('/@hookform/')) {
              return 'vendor-forms';
            }
            if (id.includes('/axios/') || id.includes('/zustand/')) {
              return 'vendor-state';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'react-router-dom',
        'zustand',
        'react-hook-form',
        'zod',
        '@hookform/resolvers/zod',
        'recharts',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': configDir,
      },
    },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
