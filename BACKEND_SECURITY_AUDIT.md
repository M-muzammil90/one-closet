# ZEVRANO Backend Security Audit

**Date:** 2026-12-23
**Scope:** Backend Express/TypeScript API (`d:\MUZAVE\Backend`) + pricing/discount integration.

## Vulnerabilities Found & Fixed
1. **Missing JWT algorithm pinning** (`src/utils/tokens.ts`) — Pinned `algorithm: 'HS256'` on sign and `algorithms: ['HS256']` on verify.
2. **Non-atomic OTP attempt increment & replay window** (`src/services/auth.service.ts`, `src/services/checkout.service.ts`) — Switched failed attempts to atomic `$inc` and OTP/reset consumption to atomic `findOneAndUpdate({ consumedAt: null }, { $set: { consumedAt } })`.
3. **Non-atomic refresh-token rotation** (`src/services/auth.service.ts`) — Switched `refreshSession` to atomic `findOneAndUpdate({ hashedRefreshToken, revokedAt: null, expiresAt: { $gt: now } }, { $set: { revokedAt } })`.
4. **JWT secret reuse allowed in production** (`src/config/env.ts`) — Enforced `JWT_ACCESS_SECRET !== JWT_REFRESH_SECRET` in `NODE_ENV=production`.
5. **5xx error `details` forwarding** (`src/middleware/errors.ts`) — Suppressed `err.details` for all `status >= 500`.
6. **Mass assignment on collection PATCH** (`src/routes/collection.routes.ts`) — Changed Zod schema from `.passthrough()` to `.strict()`.

## Controls Verified
- **Auth & RBAC**: `requireAuth` validates JWT & active account status; `requireAdmin` gates all admin/catalog/CMS/media/coupon/moderation routes; public signup hardcodes `role: 'customer'`.
- **IDOR**: `GET /api/v1/orders/my/:id` scopes query to authenticated `user`; `/track` requires matching `orderNumber` + phone suffix.
- **Pricing & Checkout Security**: Client-submitted prices rejected or ignored; authoritative DB prices computed server-side; price changes after intent/OTP trigger `409 PRICE_CONFIRMATION_REQUIRED`; duplicate/concurrent intents & cancellations are idempotent/atomic.
- **Uploads & Media**: Admin-only upload with MIME check, 5 MB limit, magic-byte validation, folder allowlist, orphan cleanup on DB failure, and `409 MEDIA_IN_USE` deletion guard via `src/utils/mediaCleanup.ts`.
- **Dependencies**: `npm audit --omit=dev` → **0 vulnerabilities**.

## Remaining Risks
- External live services (Atlas replica-set transactions, Cloudinary credentials, SMTP delivery) require staging smoke testing.
- In-memory `express-rate-limit` store should move to a shared store if horizontally scaled.
- Non-blocking Mongoose `{ new: true }` deprecation warnings remain in older queries.
