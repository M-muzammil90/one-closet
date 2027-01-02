import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import compression from 'compression';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { cloudinaryConfigured } from './config/cloudinary.js';
import { isMailConfigured } from './config/mailer.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { AppError, fail } from './utils/http.js';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import categoryRoutes from './routes/category.routes.js';
import cartRoutes from './routes/cart.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import checkoutRoutes from './routes/checkout.routes.js';
import orderRoutes from './routes/order.routes.js';
import adminRoutes from './routes/admin.routes.js';
import cmsRoutes from './routes/cms.routes.js';
import mediaRoutes from './routes/media.routes.js';
import couponRoutes from './routes/coupon.routes.js';
import reviewRoutes from './routes/review.routes.js';
import contactRoutes from './routes/contact.routes.js';
import collectionRoutes from './routes/collection.routes.js';
import fabricRoutes from './routes/fabric.routes.js';
import sizeGuideRoutes from './routes/sizeGuide.routes.js';
import colorRoutes from './routes/color.routes.js';
import themeRoutes from './routes/theme.routes.js';
import internalRoutes from './routes/internal.routes.js';
import { renderSeoHtml, robotsTxt, sitemapXml } from './routes/seo.routes.js';

export const app = express();

const serveFrontend = process.env.SERVE_FRONTEND === 'true';
const frontendDistPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
const frontendIndexPath = resolve(frontendDistPath, 'index.html');
const frontendReady = serveFrontend && existsSync(frontendIndexPath);

app.set('trust proxy', env.TRUST_PROXY_HOPS);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const allowedOrigins = [...new Set([
  'https://www.zavrenowears.com',
  'https://zavrenowears.com',
  ...env.FRONTEND_URL.split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
])];
app.use(cors({
  origin: (origin, callback) => {
    const cleanOrigin = origin ? origin.replace(/\/+$/, '') : '';
    if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || env.NODE_ENV === 'test') {
      return callback(null, true);
    }
    return callback(new AppError(403, 'Origin not allowed by CORS', 'CORS_ORIGIN_DENIED'));
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'x-cart-token'],
  exposedHeaders: ['Retry-After'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser(env.COOKIE_SECRET));

// Express 5 exposes req.query through a getter that re-parses on every access.
// Replace it with a sanitized own property so all downstream reads stay sanitized.
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') mongoSanitize.sanitize(req.body);
  if (req.params && typeof req.params === 'object') mongoSanitize.sanitize(req.params);
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = { ...(req.query as Record<string, unknown>) };
    mongoSanitize.sanitize(cleanQuery);
    Object.defineProperty(req, 'query', { value: cleanQuery, configurable: true, writable: true, enumerable: true });
  }
  next();
});

// Cookie-authenticated state changes must carry a non-form header (Bearer token
// for signed-in users, x-cart-token for guest checkout). This blocks simple
// cross-site form posts even when SameSite=None cookies are present.
app.use('/api/v1', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const path = req.originalUrl.split('?')[0];
  if (path.startsWith('/api/v1/auth/') && path !== '/api/v1/auth/me' && path !== '/api/v1/auth/activity') return next();
  if (path === '/api/v1/contact') return next();
  const hasBearer = /^Bearer\s+\S+/i.test(String(req.headers.authorization || ''));
  const hasCartToken = Boolean(req.headers['x-cart-token']);
  const isCartOrCheckout =
    path === '/api/v1/cart' ||
    path.startsWith('/api/v1/cart/') ||
    path.startsWith('/api/v1/checkout/') ||
    path === '/api/v1/coupons/validate';
  if (hasBearer || (hasCartToken && isCartOrCheckout)) return next();
  return fail(res, 403, 'CSRF protection: required request header is missing.', 'CSRF_REQUIRED');
});

app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

const readLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/health' || req.path === '/v1/health',
});
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
});
app.use('/api', readLimiter, limiter);

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { ok: false, error: { message: 'Too many requests, please try again later.' } } });
// Separate buckets per OTP flow: previously one 10/10min IP bucket was shared
// by auth verification and both checkout endpoints, so registration OTPs and
// checkout retries could lock each other out. DB-backed per-email/per-IP quotas
// remain the primary brute-force defense.
const createOtpLimiter = (max: number) => rateLimit({
  windowMs: 10 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 100 : max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: { message: 'Too many OTP requests, please wait.' } },
});
const authOtpLimiter = createOtpLimiter(10);
const checkoutSendOtpLimiter = createOtpLimiter(20);
const checkoutVerifyOtpLimiter = createOtpLimiter(20);
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth/forgot-password', authLimiter);
app.use('/api/v1/auth/reset-password', authLimiter);
app.use('/api/v1/auth/verify-email', authOtpLimiter);
app.use('/api/v1/auth/resend-email-otp', authOtpLimiter);
app.use('/api/v1/checkout/send-otp', checkoutSendOtpLimiter);
app.use('/api/v1/checkout/verify-otp', checkoutVerifyOtpLimiter);

const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 12, standardHeaders: true, legacyHeaders: false });
const trackLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });
const seoLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false });
const seoRenderLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false });
app.use('/api/v1/checkout/intent', writeLimiter);
app.use('/api/v1/reviews', writeLimiter);
app.use('/api/v1/contact', contactLimiter);
app.use('/api/v1/orders/track', trackLimiter);

async function healthHandler(_req: express.Request, res: express.Response) {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDb();
    } catch {
      // Ready state stays disconnected and returns 503 cleanly below.
    }
  }
  const dbConnected = mongoose.connection.readyState === 1;
  const status = dbConnected ? 200 : 503;
  return res.status(status).json({
    ok: dbConnected,
    service: 'zavreno-backend',
    database: dbConnected ? 'connected' : 'disconnected',
    services: {
      cloudinary: cloudinaryConfigured ? 'configured' : 'unconfigured',
      email: isMailConfigured() ? 'configured' : 'unconfigured',
    },
  });
}

app.get('/', (_req, res, next) => {
  if (frontendReady) return res.sendFile(frontendIndexPath, (error) => error && next(error));
  return res.status(200).json({ ok: true, service: 'zavreno-backend', health: '/health' });
});
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/api/v1/health', healthHandler);

// SEO endpoints are registered before static hosting and the global DB
// middleware: robots.txt must always return 200, and sitemap.xml connects
// to the database on demand before querying catalog data.
app.get('/robots.txt', robotsTxt);
app.get('/sitemap.xml', seoLimiter, sitemapXml);
app.get('/sitemap-:page.xml', seoLimiter, sitemapXml);
app.get('/api/v1/seo/render', seoRenderLimiter, renderSeoHtml);

if (frontendReady) {
  app.use(express.static(frontendDistPath, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(frontendIndexPath, (error) => error && next(error));
  });
}

app.use(async (req, _res, next) => {
  if (req.path === '/health' || req.path === '/api/health' || req.path === '/api/v1/health') {
    return next();
  }
  try {
    await connectDb();
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/collections', collectionRoutes);
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/wishlist', wishlistRoutes);
app.use('/api/v1/checkout', checkoutRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/cms', cmsRoutes);
app.use('/api/v1/media', mediaRoutes);
app.use('/api/v1/coupons', couponRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/contact', contactRoutes);
app.use('/api/v1/fabrics', fabricRoutes);
app.use('/api/v1/size-guides', sizeGuideRoutes);
app.use('/api/v1/colors', colorRoutes);
app.use('/api/v1/theme', themeRoutes);
app.use('/api/v1/internal', internalRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;





