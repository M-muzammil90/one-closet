import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

function isPlaceholder(value: string | undefined) {
  if (!value) return true;
  const trimmed = value.trim();
  // Never accept public sample tokens (e.g. the jwt.io HS256 example secret).
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(trimmed)) return true;
  return /YOUR_|replace_|change[-_ ]?this|example\.com|localhost|my_|placeholder/i.test(trimmed);
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).optional().default(1),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  COOKIE_SECRET: z.string().min(8).default('change-cookie-secret'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  EMAIL_PROVIDER: z.enum(['smtp', 'resend']).default('smtp'),
  EMAIL_FROM_NAME: z.string().trim().min(1).max(120).regex(/^[^\r\n<>]*$/, 'EMAIL_FROM_NAME must not contain line breaks or angle brackets').default('ZAVRENO Support'),
  EMAIL_FROM_ADDRESS: z.union([z.string().trim().email(), z.literal('')]).default(''),
  EMAIL_REPLY_TO: z.union([z.string().trim().email(), z.literal('')]).default(''),
  SUPPORT_EMAIL: z.union([z.string().trim().email(), z.literal('')]).default(''),
  APP_BASE_URL: z.union([z.string().url(), z.literal('')]).default(''),
  EMAIL_API_KEY: z.string().optional().default(''),
  SMTP_HOST: z.string().trim().max(255).optional().default('smtp.resend.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional().default(465),
  SMTP_SECURE: z.preprocess((raw) => {
    if (raw === undefined || raw === null || typeof raw === 'boolean') return raw === undefined || raw === null ? true : raw;
    if (typeof raw === 'string') {
      const normalized = raw.trim().toLowerCase();
      if (normalized === '' || normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
      if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    }
    return 'INVALID_SMTP_SECURE_VALUE';
  }, z.boolean()).default(true),
  SMTP_USER: z.string().trim().max(320).refine(
    (v) => v === '' || v === 'resend' || /^[^\s@,;<>"\\]+@[^\s@,;<>"\\]+\.[^\s@,;<>"\\]+$/.test(v),
    'SMTP_USER must be "resend" (Resend SMTP) or a valid email address (Gmail dev/rollback)'
  ).optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  // Legacy sender format is retained for one deployment cycle while hosting secrets migrate.
  EMAIL_FROM: z.string().optional().default(''),
  OTP_HASH_SECRET: z.string().optional().default('development-otp-pepper-change-before-production'),
  ADMIN_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000, 'ADMIN_IDLE_TIMEOUT_MS must be at least 1000 ms').max(24 * 60 * 60 * 1000, 'ADMIN_IDLE_TIMEOUT_MS must not exceed 24 hours').default(30 * 60 * 1000),
  CRON_SECRET: z.string().optional().default(''),
  ORDER_NOTIFICATION_EMAIL: z.union([z.string().trim().email(), z.literal('')]).default(''),
  ADMIN_BOOTSTRAP_EMAIL: z.string().optional().default(''),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().optional().default(''),
  ADMIN_BOOTSTRAP_NAME: z.string().optional().default('ZEVRANO Admin'),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== 'production') return;

  const requireProdValue = (path: keyof typeof value, message: string, minLength = 1) => {
    const raw = value[path];
    const str = typeof raw === 'number' ? String(raw) : String(raw ?? '');
    if (str.trim().length < minLength || isPlaceholder(str)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    }
  };

  requireProdValue('MONGODB_URI', 'Production MONGODB_URI must be a real MongoDB Atlas URI', 20);

  const origins = value.FRONTEND_URL.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
  if (origins.length === 0 || origins.some((origin) => !origin.startsWith('https://') || isPlaceholder(origin))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FRONTEND_URL'],
      message: 'Production FRONTEND_URL must be one or more real https origins',
    });
  }

  requireProdValue('JWT_ACCESS_SECRET', 'Production JWT_ACCESS_SECRET must be a unique random value of at least 32 characters (no placeholders)', 32);
  requireProdValue('JWT_REFRESH_SECRET', 'Production JWT_REFRESH_SECRET must be a unique random value of at least 32 characters (no placeholders)', 32);
  if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_REFRESH_SECRET'],
      message: 'Production JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values',
    });
  }
  requireProdValue('COOKIE_SECRET', 'Production COOKIE_SECRET must be a unique random value of at least 16 characters (no placeholders)', 16);

  if (value.EMAIL_PROVIDER === 'resend') {
    if (!value.EMAIL_API_KEY.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_API_KEY'], message: 'EMAIL_API_KEY is required when EMAIL_PROVIDER=resend.' });
    }
    if (!value.EMAIL_FROM_ADDRESS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_FROM_ADDRESS'], message: 'Resend requires a verified sender address in EMAIL_FROM_ADDRESS.' });
    }
  } else {
    if (!value.SMTP_HOST.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_HOST'], message: 'SMTP_HOST is required for production SMTP (use smtp.resend.com).' });
    }
    if (!value.SMTP_USER.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_USER'], message: 'SMTP_USER is required for production SMTP (use resend for Resend SMTP).' });
    }
    if (!value.SMTP_PASS.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_PASS'], message: 'SMTP_PASS is required for production SMTP.' });
    }
    if (value.SMTP_HOST.trim().toLowerCase() === 'smtp.resend.com') {
      if (value.SMTP_USER.trim() !== 'resend') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_USER'], message: 'Resend SMTP requires SMTP_USER=resend.' });
      }
      const fromAddr = (value.EMAIL_FROM_ADDRESS || value.EMAIL_FROM.match(/<([^<>\s]+)>/)?.[1] || '').trim().toLowerCase();
      if (!fromAddr || isPlaceholder(fromAddr)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_FROM_ADDRESS'], message: 'Resend SMTP requires a verified sender address in EMAIL_FROM_ADDRESS.' });
      } else if (fromAddr === 'onboarding@resend.dev') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_FROM_ADDRESS'], message: 'Do not use onboarding@resend.dev in production; use your verified domain address.' });
      }
    }
    if (value.SMTP_PORT === 465 && !value.SMTP_SECURE) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_SECURE'], message: 'Port 465 uses implicit TLS: set SMTP_SECURE=true (or use port 587 with SMTP_SECURE=false for STARTTLS).' });
    }
    if (value.SMTP_PORT === 587 && value.SMTP_SECURE) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_SECURE'], message: 'Port 587 uses STARTTLS: set SMTP_SECURE=false (or use port 465 with SMTP_SECURE=true for implicit TLS).' });
    }
  }
  requireProdValue('OTP_HASH_SECRET', 'Production OTP_HASH_SECRET must be a unique random secret of at least 32 characters.', 32);
  if (value.OTP_HASH_SECRET === 'development-otp-pepper-change-before-production') {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['OTP_HASH_SECRET'], message: 'Replace the development OTP pepper with an independently generated production secret.' });
  }
  if (value.OTP_HASH_SECRET === value.JWT_ACCESS_SECRET || value.OTP_HASH_SECRET === value.JWT_REFRESH_SECRET) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['OTP_HASH_SECRET'], message: 'OTP_HASH_SECRET must be independent from JWT secrets.' });
  }
  requireProdValue('CRON_SECRET', 'Production CRON_SECRET must be a unique random secret of at least 32 characters.', 32);
  if (value.OTP_HASH_SECRET === value.CRON_SECRET) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['CRON_SECRET'], message: 'CRON_SECRET and OTP_HASH_SECRET must be independent values.' });
  }
  if (!value.APP_BASE_URL || !value.APP_BASE_URL.startsWith('https://') || isPlaceholder(value.APP_BASE_URL)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['APP_BASE_URL'], message: 'Production APP_BASE_URL must be the public HTTPS website URL.' });
  }

  if (!value.CLOUDINARY_CLOUD_NAME || !value.CLOUDINARY_API_KEY || !value.CLOUDINARY_API_SECRET) {
    console.warn('[env] Cloudinary credentials are incomplete; media upload endpoints will return 503 until configured.');
  }

  if (value.ADMIN_BOOTSTRAP_PASSWORD && isPlaceholder(value.ADMIN_BOOTSTRAP_PASSWORD)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ADMIN_BOOTSTRAP_PASSWORD'],
      message: 'Replace ADMIN_BOOTSTRAP_PASSWORD before running seed:admin in production',
    });
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

// Non-fatal local diagnostics. Never log credential values, addresses or secrets.
// Skipped in test runs where individual suites intentionally stub partial env vars.
if (env.NODE_ENV !== 'test') {
  if (env.EMAIL_PROVIDER === 'smtp') {
    if (!env.SMTP_HOST.trim() || !env.SMTP_USER.trim() || !env.SMTP_PASS.trim()) {
      console.warn('[env] SMTP email is incomplete: set SMTP_HOST, SMTP_USER and SMTP_PASS to enable outbound email.');
    } else {
      if (env.SMTP_HOST.trim().toLowerCase() === 'smtp.resend.com' && !env.EMAIL_FROM_ADDRESS && !env.EMAIL_FROM) {
        console.warn('[env] Resend SMTP requires EMAIL_FROM_ADDRESS (e.g. support@zavrenowears.com) as the verified sender.');
      }
      if (env.SMTP_PORT === 465 && !env.SMTP_SECURE) {
        console.warn('[env] Port 465 requires implicit TLS; transport will enforce secure=true. Set SMTP_SECURE=true to make this explicit.');
      }
    }
  } else if (env.EMAIL_PROVIDER === 'resend' && !env.EMAIL_API_KEY.trim()) {
    console.warn('[env] EMAIL_PROVIDER=resend is selected but EMAIL_API_KEY is empty; outbound email is disabled until configured.');
  }
}


