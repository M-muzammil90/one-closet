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
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default('MUZAVE <no-reply@muzave.com>'),
  ADMIN_BOOTSTRAP_EMAIL: z.string().optional().default(''),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().optional().default(''),
  ADMIN_BOOTSTRAP_NAME: z.string().optional().default('MUZAVE Admin'),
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

  const origins = value.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean);
  if (origins.length === 0 || origins.some((origin) => !origin.startsWith('https://') || isPlaceholder(origin))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FRONTEND_URL'],
      message: 'Production FRONTEND_URL must be one or more real https origins',
    });
  }

  requireProdValue('JWT_ACCESS_SECRET', 'Production JWT_ACCESS_SECRET must be a unique random value of at least 32 characters (no placeholders)', 32);
  requireProdValue('JWT_REFRESH_SECRET', 'Production JWT_REFRESH_SECRET must be a unique random value of at least 32 characters (no placeholders)', 32);
  requireProdValue('COOKIE_SECRET', 'Production COOKIE_SECRET must be a unique random value of at least 32 characters (no placeholders)', 32);

  requireProdValue('CLOUDINARY_CLOUD_NAME', 'Production CLOUDINARY_CLOUD_NAME is required for media uploads');
  requireProdValue('CLOUDINARY_API_KEY', 'Production CLOUDINARY_API_KEY is required for media uploads');
  requireProdValue('CLOUDINARY_API_SECRET', 'Production CLOUDINARY_API_SECRET is required for media uploads');

  requireProdValue('SMTP_HOST', 'Production SMTP_HOST is required for verification/checkout emails');
  requireProdValue('SMTP_USER', 'Production SMTP_USER is required for verification/checkout emails');
  requireProdValue('SMTP_PASS', 'Production SMTP_PASS is required for verification/checkout emails');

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
