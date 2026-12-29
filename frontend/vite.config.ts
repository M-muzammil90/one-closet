import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import {defineConfig} from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const CANONICAL_SITE_URL = 'https://www.zavrenowears.com';

function resolveCanonicalOrigin(): string {
  const override = String(process.env.SEO_CANONICAL_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+$/i.test(override)) return override;
  return CANONICAL_SITE_URL;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. robots.txt and sitemap.xml are copied from
      // public/ (sitemap.xml is generated from the live catalog API before
      // Vite builds) and are intentionally not overwritten here.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        transformIndexHtml(html: string) {
          const origin = resolveCanonicalOrigin();
          return html
            .replaceAll('https://www.zavrenowears.com/assets/brand/zavreno-logo-primary.png', `${origin}/assets/brand/zavreno-logo-primary.png`)
            .replaceAll('content="https://www.zavrenowears.com/"', `content="${origin}/"`);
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

          // Emit static noindex,nofollow HTML shells for private/transactional routes
          // so direct static hits also expose noindex in initial HTML.
          const indexHtmlPath = path.resolve(distDir, 'index.html');
          if (fs.existsSync(indexHtmlPath)) {
            const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
            const noindexHtml = baseHtml
              .replace(
                /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
                '<meta name="robots" content="noindex,nofollow" />'
              )
              .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\s*/gi, '')
              .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>\s*/gi, '');
            const privateRoutes = [
              'cart',
              'checkout',
              'order-confirmation',
              'account',
              'wishlist',
              'login',
              'register',
              'forgot-password',
              'reset-password',
              'track-order',
              'admin',
            ];
            for (const route of privateRoutes) {
              const routeDir = path.resolve(distDir, route);
              fs.mkdirSync(routeDir, { recursive: true });
              fs.writeFileSync(path.resolve(routeDir, 'index.html'), noindexHtml, 'utf8');
            }
            // Move dist/index.html -> dist/app.html so Vercel evaluates the "/"
            // crawler rewrite before falling back to the React SPA shell.
            fs.renameSync(indexHtmlPath, path.resolve(distDir, 'app.html'));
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
