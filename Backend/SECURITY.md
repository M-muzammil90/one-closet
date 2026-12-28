# ZAVRÉNO Backend Security Architecture

## 1. Authentication & Sessions
- **Password Hashing**: `bcryptjs` (cost factor `12`). `passwordHash` is stripped from all API responses via `safeUser()`.
- **JWT Tokens** (`Backend/src/utils/tokens.ts`): Access (`15m`) and Refresh (`7d`) tokens sign and verify with pinned `algorithm: 'HS256'` / `algorithms: ['HS256']`. Production validation enforces distinct `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (≥32 chars, no placeholders).
- **Refresh Rotation**: `refreshSession()` atomically revokes the used `RefreshSession` (`findOneAndUpdate` on `revokedAt: null`) and issues a new pair; `logout()` revokes the session and clears `httpOnly` cookies.

## 2. Authorization & IDOR Protection
- **RBAC** (`Backend/src/middleware/auth.ts`): `requireAuth` loads the user from MongoDB and requires `accountStatus === 'active'`. `requireAdmin` enforces `role === 'admin'` on all admin, catalog write, CMS, media, coupon, and review moderation endpoints. Public registration hardcodes `role: 'customer'`.
- **Ownership**: `GET /api/v1/orders/my/:id` scopes queries to `{ _id, user: req.user.id }`. Public `/api/v1/orders/track` requires matching `orderNumber` and last 10 digits of `phone`.

## 3. Request Validation, CSRF & Rate Limiting
- **Zod + Strict Schemas**: `validate()` validates `body`, `params`, and `query` (mutating Express 5 `req.query` in place) using `.strict()` schemas to prevent mass assignment.
- **NoSQL Injection & Headers**: `helmet()`, `express-mongo-sanitize` on `body`/`params`/`query`, `1mb` JSON/URL-encoded limits, and strict CORS allowlist.
- **CSRF**: State-changing `/api/v1/*` routes (except `/auth/*` login/signup/refresh/reset and `/contact`) require `Authorization: Bearer`. `x-cart-token` is restricted strictly to `/api/v1/cart*` and `/api/v1/checkout/*` routes so it cannot satisfy CSRF checks on account, wishlist, or admin endpoints.
- **Rate Limiting**: Global `/api` limiter (`300/15m`), auth limiter (`30/15m`), separated OTP limiters (`10/10m` auth, `20/10m` checkout), plus MongoDB-backed `OtpRateLimit` (`OTP_HASH_SECRET`) and send-locks.
- **Error Handling** (`Backend/src/middleware/errors.ts`): Never forwards `err.details` or stack traces on `status >= 500`.

## 4. Production Deployment Security Checklist
- Set `NODE_ENV=production`, real `https://` `FRONTEND_URL` and `APP_BASE_URL`, and `TRUST_PROXY_HOPS` (`1` direct Vercel, `2` behind frontend rewrite).
- Generate independent ≥32-char secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HASH_SECRET`, `CRON_SECRET`, and ≥16-char `COOKIE_SECRET`.
- Set `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=resend`, `SMTP_PASS=<Resend SMTP password>`, `EMAIL_FROM_ADDRESS=support@zavrenowears.com`.
- Ensure `.env` files are never committed (protected by `.gitignore`).
