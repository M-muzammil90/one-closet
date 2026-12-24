# ZEVRANO Backend Implementation & Security Review Status

**Last updated:** 2026-12-23
**Staging Integration Ready:** **YES** (pending live staging MongoDB Atlas, Cloudinary, and SMTP smoke tests before production cutover).
**Production Ready:** **NOT YET CLAIMED** until staging integration tests run against real Atlas (replica set transactions), Cloudinary, and SMTP credentials.

## 1. Security Checks Completed (10/10)

| # | Area | Status | Evidence / Notes |
|---|---|---|---|
| 1 | Authentication & JWT validation | **PASS** | `requireAuth` validates JWT, loads user from DB, and enforces `accountStatus === 'active'`. Access (`15m`) & refresh (`7d`) tokens now pin `HS256` explicitly in `src/utils/tokens.ts`. Refresh token rotation is now atomic (`RefreshSession.findOneAndUpdate`) in `src/services/auth.service.ts`. |
| 2 | Customer-to-customer order IDOR | **PASS** | `GET /api/v1/orders/my/:id` queries `{ _id, user: userId }`. Public `/track` requires matching `orderNumber` + last 10 digits of `phone` and is rate-limited (`20 / 15m`). Verified `404` on cross-customer access in `tests/gap-closure.test.ts`. |
| 3 | Admin & role-based authorization | **PASS** | All `/api/v1/admin/*`, write catalog/CMS/coupon/media/review-moderation routes enforce `requireAuth, requireAdmin`. Public registration hardcodes `role: 'customer'`. Verified `403` for customer on `/api/v1/admin/dashboard`. |
| 4 | Mass assignment & request validation | **PASS** | `validate()` runs Zod schemas across `body`/`query`/`params` (Express 5 safe in-place `query` mutation). Fixed `PATCH /api/v1/collections/:id` from `.passthrough()` to `.strict()`. Verified `400` on injected unexpected fields in `tests/gap-closure.test.ts`. |
| 5 | Email OTP expiry, attempts & replay | **PASS** | SHA-256 hashed OTPs with constant-time `hashesEqual`, TTL expiry, 60s resend cooldown, and `maxAttempts: 5`. Hardened `verifyEmailOtp`, `resetPassword`, and `verifyCheckoutOtpAndPlaceOrder` to use atomic `$inc` for failed attempts and atomic `consumedAt` claim on verification/reset to eliminate concurrent replay/brute-force races. |
| 6 | Checkout idempotency & duplicate prevention | **PASS** | `completed` intent check runs before OTP lookup (after verifying `checkoutTokenHash`). Atomic lock (`order_creating`) prevents concurrent duplicate orders. Explicit `acceptedPricingTotal` check rejects stale totals (`409 PRICE_CONFIRMATION_REQUIRED`). Verified in `integration.test.ts` and `gap-closure.test.ts`. |
| 7 | Inventory concurrency & cancellations | **PASS** | Atomic conditional stock decrements (`stock: { $gte: qty }`), standalone compensating rollback (restores stock, removes orphan `order_deduction` history, decrements coupon count, resets stuck intent), and atomic `Order.findOneAndUpdate` for cancellation stock restoration so repeated/concurrent cancels restore **once**. |
| 8 | Production env & test-only settings | **PASS** | `src/config/env.ts` validates production URIs (`https://` origins, no placeholder secrets, minimum lengths). Added check requiring `JWT_ACCESS_SECRET !== JWT_REFRESH_SECRET` in production. `otpLimiter` relaxes to `100` **only** when `NODE_ENV === 'test'` (strictly `10` in production). |
| 9 | CORS, sensitive data & error responses | **PASS** | Strict origin allowlist with `CORS_ORIGIN_DENIED` (`403`) outside `test`. CSRF header guard (`Authorization: Bearer` or `x-cart-token`) on non-auth state changes. `passwordHash` stripped by `safeUser`. `src/middleware/errors.ts` now suppresses `err.details` for all `status >= 500`. |
| 10 | Cloudinary upload & deletion safety | **PASS** | Admin-only upload with MIME filter, 5 MB limit, magic-byte image signature validation, folder allowlist, and orphan cleanup on DB failure. Shared `src/utils/mediaCleanup.ts` blocks deletion of referenced assets (`409 MEDIA_IN_USE`) and safely deletes unreferenced replaced assets across Products, Categories, Collections, Banners, Fabrics, and CMS branding. |

## 2. Issues Found & Fixes Applied

1. **JWT algorithm pinning missing** (`Backend/src/utils/tokens.ts`): Pinned `algorithm: 'HS256'` on sign and `algorithms: ['HS256']` on verify.
2. **Non-atomic OTP attempt increments & replay window** (`Backend/src/services/auth.service.ts`, `Backend/src/services/checkout.service.ts`): Switched failed attempts to atomic `$inc` and `verifyEmailOtp`/`resetPassword` consumption to atomic `findOneAndUpdate({ consumedAt: null }, { $set: { consumedAt } })`.
3. **Non-atomic refresh token rotation** (`Backend/src/services/auth.service.ts`): Switched `refreshSession` to atomic `findOneAndUpdate({ hashedRefreshToken, revokedAt: null, expiresAt: { $gt: now } }, { $set: { revokedAt } })`.
4. **JWT secret reuse not blocked in production** (`Backend/src/config/env.ts`): Added `superRefine` check requiring `JWT_ACCESS_SECRET !== JWT_REFRESH_SECRET` when `NODE_ENV === 'production'`.
5. **5xx error `details` forwarding** (`Backend/src/middleware/errors.ts`): Set `details = status >= 500 ? undefined : err.details`.
6. **Debug artifact cleanup**: Deleted `Backend/_dbg.mjs`.

## 3. Tests Executed & Results

- `npm run build` (`tsc -p tsconfig.json`): **PASS** (exit `0`)
- `npx vitest run` (`NODE_ENV=test`, `MONGODB_URI_TEST=mongodb://127.0.0.1:27017/zevrano_test`): **PASS — 4/4 files, 28/28 tests**
  - `tests/variant-resolution.test.ts`: **6/6**
  - `tests/pricing.test.ts`: **7/7**
  - `tests/integration.test.ts`: **6/6**
  - `tests/gap-closure.test.ts`: **9/9**
- Previously verified in same gap-closure cycle (no dependency changes since):
  - `npm audit --omit=dev`: **0 vulnerabilities**
  - `npx tsx src/scripts/migrate.ts` (dry-run): **PASS** (no writes performed)

## 4. Remaining Risks Before Production

- **Live external services untested**: All automated tests ran against isolated local standalone MongoDB with mocked SMTP and Cloudinary. Staging must verify:
  - MongoDB Atlas replica set transaction path (`session.withTransaction`).
  - Real Cloudinary upload/replace/delete credentials (earlier logs showed an invalid `cloud_name`).
  - Real SMTP OTP and order email delivery.
- **Distributed rate limiting**: `express-rate-limit` currently uses in-memory store (sufficient for single instance; consider Redis/Mongo-backed store if scaling horizontally across multiple serverless/container instances).
- **Mongoose deprecation warning**: Minor console warning about `{ new: true }` vs `{ returnDocument: 'after' }` remains in older `findOneAndUpdate` calls (non-blocking).
- **Pre-deploy migration**: Run `migrate.ts` in dry-run mode against staging first; never run `--apply` on production without an Atlas snapshot.

## 5. Verdict

- **Can staging integration safely begin?** **YES.** No critical code-level security blockers remain in the local backend codebase.
- **Production cutover prerequisite:** Complete staging smoke tests with live Atlas, Cloudinary, and SMTP before marking production-ready.

## 6. Dynamic Category-Based Inventory Management (`/admin/inventory`) & Staging Verification

- **Backend**:
  - Extended `adminInventory()` in `Backend/src/services/order.service.ts` to populate `category` (`name slug department`) and include `images` and discount fields.
  - Wired `validate(updateVariantStockSchema)` onto `PATCH /api/v1/products/:id/variants/:variantId/stock` in `Backend/src/routes/product.routes.ts` so negative/invalid stock payloads are rejected with `400`.
- **Frontend**: Upgraded `frontend/src/pages/admin/AdminInventoryPage.tsx` to load actual categories dynamically from MongoDB, show **All Categories** + per-category tabs with live counts/units, scoped KPI cards (Total Products, Total Available Stock, Low Stock, Out of Stock), search + status filter (`All`, `In Stock`, `Low Stock`, `Out of Stock`), expandable per-variant stock table, simple-product `inventoryStock` editing, and confirmation prompts on Save / `+5` Restock.
- **Staging Verification (`npm run verify:staging` via `Backend/src/scripts/verifyStaging.ts`)**:
  - **Cloudinary Upload & Delete**: **PASS** (uploaded and deleted a 1x1 smoke asset cleanly).
  - **Nodemailer SMTP**: **PASS** (`transporter.verify()` succeeded; live email send skipped unless `STAGING_TEST_EMAIL` is set).
  - **MongoDB Atlas Replica-Set Transactions**: **BLOCKED** (`MONGODB_URI_STAGING` is not configured; script intentionally refuses to run against production `MONGODB_URI`).
- **Verification**:
  - Backend `npm run build` (`tsc -p tsconfig.json`): **PASS**
  - Backend `npx vitest run` (`MONGODB_URI_TEST=mongodb://127.0.0.1:27017/zevrano_test`): **PASS — 4/4 files, 34/34 tests** (`variant-resolution` 6/6, `pricing` 10/10, `integration` 6/6, `gap-closure` 12/12).
  - Frontend `npm run lint` (`tsc --noEmit`): **PASS**
  - Frontend `npm run build` (`vite build`): **PASS** (6.07s)

## 7. Coupon Code System Fix (`/admin/coupons` & `/api/v1/coupons`)

- **Root Cause**: `AdminCouponsPage.tsx` used a date-only `<input type="date">` (`YYYY-MM-DD`) and `useCatalogStore.ts` forwarded `...input` (including extra frontend-only keys `value`, `minOrder`, `expiresAt`) alongside `expiryDate: "2027-12-31"` into strict `couponCreateSchema`/`couponUpdateSchema`, triggering `Invalid ISO datetime` (and `.strict()` validation errors).
- **Fixes Applied**:
  - Updated `frontend/src/pages/admin/AdminCouponsPage.tsx` to use `<input type="datetime-local">` for Start Date & Time and Expiry Date & Time, converting local timezone input to UTC ISO 8601 (`toISOString()`) on submit and formatting stored UTC ISO dates back into the admin's local timezone for display/editing.
  - Updated `frontend/src/store/useCatalogStore.ts` (`mapCoupon`, `addCoupon`, `updateCoupon`) and `frontend/src/types/index.ts` (`Coupon`) to preserve full ISO datetimes and send only strict backend-accepted fields (`discountValue`, `minimumOrder`, `maximumDiscount`, `startDate`, `expiryDate`, `usageLimit`, `perUserUsageLimit`, `active`).
  - Updated `Backend/src/validators/commerce.validators.ts` (`z.string().datetime({ offset: true })`) and `Backend/src/routes/coupon.routes.ts` (`startDate >= expiryDate` rejection).
- **Verification**: Covered in `Backend/tests/gap-closure.test.ts` (date-only/invalid ISO rejection, offset ISO support, optional null expiry, `expiry <= start` rejection, future/expired/inactive rejection, duplicate `409`, `>100%`/negative discount rejection, non-negative checkout totals, and concurrent `usageLimit: 1` race safety).



