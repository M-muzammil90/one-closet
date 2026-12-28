# ZAVRENO transactional email setup (Gmail SMTP)

This document describes how ZAVRENO sends transactional email today, how to configure it locally and on Vercel, how to verify it, and what is **not** guaranteed.

> **Important:** Passing SMTP authentication (`transporter.verify()`) and receiving a `250 OK` acceptance from Gmail mean **Google accepted the message for delivery**. They do **not** prove inbox placement. Final placement (Primary, Promotions, Spam, or rejection after acceptance) is decided by the recipient's mailbox provider.

---

## 1. Architecture

All application transactional email goes through one module: **`src/config/mailer.ts`**.

- **Transport:** Nodemailer SMTP (`nodemailer` `^10.6.7`), cached as a single transporter instance per process (`pool: false`).
- **Default provider:** `EMAIL_PROVIDER=smtp` with Gmail SMTP (`smtp.gmail.com`, port `465`, implicit TLS `SMTP_SECURE=true`).
- **Sender (From) address:** Always pinned to `SMTP_USER` (trimmed, lowercased) — `zavrenosupport@gmail.com`. `EMAIL_FROM` and `EMAIL_FROM_ADDRESS` are **ignored** for the SMTP From address so the header cannot drift away from the authenticated Gmail account.
- **Sender display name:** `EMAIL_FROM_NAME` (default `ZAVRENO Support`, sanitized of quotes, angle brackets, and control characters). Full header: `"ZAVRENO Support" <zavrenosupport@gmail.com>`.
- **Reply-To:** `EMAIL_REPLY_TO` if non-empty, otherwise `SMTP_USER` (`zavrenosupport@gmail.com`).
- **Support links in templates:** `SUPPORT_EMAIL` if set, else `EMAIL_REPLY_TO` if set, else `zavrenosupport@gmail.com`. Both HTML (`mailto:` link) and plain text (`Support: ...`) render this address.
- **TLS security:**
  - Port `465` always enforces `secure: true` (implicit TLS) regardless of `SMTP_SECURE`.
  - Port `587` with `SMTP_SECURE=false` uses `requireTLS: true` (STARTTLS is mandatory; Nodemailer will never fall back to authenticating in cleartext).
  - `tls.minVersion: 'TLSv1.2'`, timeouts `8s` connect / `8s` greeting / `12s` socket, `disableFileAccess: true`, `disableUrlAccess: true`, `logger: false`, `debug: false`.
  - `SMTP_PASS` whitespace is stripped automatically **only** when `SMTP_HOST` is a `gmail.com` host (Google displays App Passwords in 4-character groups with spaces). On non-Gmail SMTP hosts the password is used verbatim.
- **No automatic Resend fallback.** `EMAIL_PROVIDER=resend` (plus `EMAIL_API_KEY` and a verified `EMAIL_FROM_ADDRESS`) still exists as an explicit opt-in legacy HTTPS API branch in `sendMail`. If Gmail SMTP fails, the code never silently switches to Resend.
- **Startup check:** `verifyMailer()` runs non-blockingly at startup in both `src/server.ts` (long-lived Node process) and `api/index.mjs` (Vercel serverless function, at module load and after DB connect in the handler). It is cached (5 min on success, 30 s on failure), deduplicates concurrent calls, and **never crashes the server** if SMTP verification fails.
- **Environment validation:** `src/config/env.ts` validates email variables at process start via Zod. Production (`NODE_ENV=production`) refuses to boot with invalid port/secure combinations, missing SMTP credentials, or (for `EMAIL_PROVIDER=resend`) missing Resend credentials. Non-production logs non-fatal, value-free `[env]` warnings for incomplete SMTP settings or a legacy From address that differs from `SMTP_USER`.

---

## 2. Getting a Google App Password

Gmail does not accept your normal Google Account password for SMTP.

1. Sign in to the Google Account **`zavrenosupport@gmail.com`** at <https://myaccount.google.com/>.
2. Go to **Security** → enable **2-Step Verification** (required before App Passwords are offered).
3. Open **Security → 2-Step Verification → App passwords** (or visit <https://myaccount.google.com/apppasswords>).
4. Create an app password named e.g. `ZAVRENO Backend SMTP`.
5. Google shows a **16-character password** (often displayed as 4 groups of 4 letters). Copy it and store it only as the backend secret `SMTP_PASS`. Spaces are stripped by the app for Gmail.
6. Keep **2-Step Verification** enabled. If you change the account password or revoke the app password, generate a new App Password and update `SMTP_PASS` in every environment.

> Google Workspace accounts only show App Passwords if the Workspace admin allows them. `zavrenosupport@gmail.com` is a consumer `@gmail.com` account, where App Passwords work once 2-Step Verification is on.

---

## 3. Environment variables

Never prefix any backend mail variable with `VITE_`. `VITE_*` variables are bundled into public browser JavaScript and would expose secrets.

| Variable | Default | Required | Meaning |
| --- | --- | --- | --- |
| `EMAIL_PROVIDER` | `smtp` | Yes (explicitly set) | `smtp` (Gmail) or `resend` (explicit legacy opt-in). No automatic fallback. |
| `SMTP_HOST` | `smtp.gmail.com` | Yes in prod | SMTP server hostname. |
| `SMTP_PORT` | `465` | Yes (explicitly set) | `465` for implicit TLS (recommended) or `587` for STARTTLS. Range `1–65535`. |
| `SMTP_SECURE` | `true` | Yes (explicitly set) | `true`/`1`/`yes` or `false`/`0`/`no` (case-insensitive). Use `true` with `465`, `false` with `587`. Invalid strings fail startup validation. Port `465` forces `secure:true` at runtime; port `587` with `false` forces `requireTLS:true`. |
| `SMTP_USER` | `''` | Yes in prod | Full Gmail address: `zavrenosupport@gmail.com`. Validated as an email address. This is always the SMTP From address. |
| `SMTP_PASS` | `''` | Yes in prod | Google **App Password** (16 characters; spaces allowed). Never log or commit it. |
| `EMAIL_FROM_NAME` | `ZAVRENO Support` | Optional | Display name in `From:` only. Must not contain `<`, `>`, `"`, CR, or LF (rejected by Zod). Templates always brand as `ZAVRENO`, never `ZAVRENO Support`. |
| `EMAIL_REPLY_TO` | `''` → falls back to `SMTP_USER` | Optional | Reply-To header and fallback support email. Must be a mailbox that actually receives mail. |
| `SUPPORT_EMAIL` | `''` → falls back to `EMAIL_REPLY_TO`, then `zavrenosupport@gmail.com` | Optional | Address shown in template footers and `mailto:` support links. |
| `EMAIL_FROM` | `''` | Ignored for SMTP From | Legacy combined header (`"Name <addr>"`). Ignored for SMTP sending; used only as legacy fallback for `EMAIL_PROVIDER=resend` sender parsing. |
| `EMAIL_FROM_ADDRESS` | `''` | Ignored for SMTP From | Legacy address override. Ignored for SMTP sending. **Required** when `EMAIL_PROVIDER=resend` (must be a verified Resend sender). |
| `EMAIL_API_KEY` | `''` | Only for Resend | Resend API key. Unused when `EMAIL_PROVIDER=smtp`. |
| `APP_BASE_URL` | `''` | Yes in prod (`https://www.zavrenowears.com`) | Primary public storefront origin for **all** email links (tracking, sign-in, admin orders, password reset). Must be a public `https://` origin; `http://`, localhost, loopback, and private IPs are ignored by email URL resolution. |
| `FRONTEND_URL` | `http://localhost:5173` | Yes (`https://www.zavrenowears.com` in prod) | Allowed frontend origin(s), comma-separated. Prod requires HTTPS origin(s). Used for email links when `APP_BASE_URL` is unset or not a valid public HTTPS origin (same strict HTTPS/public-origin rules). |
| `OTP_HASH_SECRET` | dev default | Yes in prod | ≥32 chars random secret, independent of JWT secrets and `CRON_SECRET`. HMAC pepper for OTP hashes (not email-specific, required for OTP flows). |
| `CRON_SECRET` | `''` | Yes in prod | ≥32 chars random secret, independent of `OTP_HASH_SECRET`. Authorizes `Authorization: Bearer <CRON_SECRET>` on the email outbox drain endpoint. |
| `ORDER_NOTIFICATION_EMAIL` | `''` | Optional | If set to a valid email, admin new-order notification emails are queued to this address (and the admin notification toggle must enable them). Use a working inbox — not `@zavrenowears.com` today. |

### Recommended production (Vercel) values

```dotenv
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=zavrenosupport@gmail.com
SMTP_PASS=<16-character Google App Password>
EMAIL_FROM_NAME=ZAVRENO Support
EMAIL_REPLY_TO=zavrenosupport@gmail.com
SUPPORT_EMAIL=zavrenosupport@gmail.com
APP_BASE_URL=https://www.zavrenowears.com
FRONTEND_URL=https://www.zavrenowears.com,https://zavrenowears.com
```

`EMAIL_FROM` and `EMAIL_FROM_ADDRESS` do not need to be set for Gmail SMTP (if left in Vercel from older setups, they are ignored for the SMTP `From:` header).

### Port 587 alternative

If a network blocks outbound port `465`:

```dotenv
SMTP_PORT=587
SMTP_SECURE=false
```

Nodemailer connects in plaintext and **requires** STARTTLS upgrade (`requireTLS: true`) before `AUTH`, and TLS is at least TLSv1.2. In `NODE_ENV=production`, Zod rejects mismatched pairs (`465` + `false`, or `587` + `true`). Prefer `465` + `SMTP_SECURE=true` on Vercel (verified working against `smtp.gmail.com`).

---

## 4. Local development setup

1. Copy `Backend/.env.example` to `Backend/.env` (`.env` is gitignored — verify with `git check-ignore Backend/.env`).
2. Fill in local `MONGODB_URI`, JWT secrets, and mail variables from the recommended block above.
3. Put the real 16-character App Password in `SMTP_PASS`. Never commit `.env`.
4. `FRONTEND_URL` may stay `http://localhost:3000` for local CORS, but **email links never use `http://` or `localhost`** (even in development). `APP_BASE_URL` / `FRONTEND_URL` only affect email links when they are public `https://` origins; otherwise email links use `https://www.zavrenowears.com` (to test links against an HTTPS staging origin, set `APP_BASE_URL` to that `https://` origin).
5. Start the API from `Backend/`:
   ```bash
   npm install
   npm run build      # tsc -p tsconfig.json (required: api/index.mjs imports ../dist)
   npm run dev        # tsx watch src/server.ts
   ```
   In non-test environments, startup logs a `[mail]` line for `email.verify` once `verifyMailer()` finishes (non-blocking).
6. Run tests (all SMTP tests are **mocked**; `npm test` never contacts Gmail or sends email):
   ```bash
   npm test
   ```

---

## 5. Vercel deployment checklist

Backend deployment (`Backend/vercel.json`) runs `npm run build` (`tsc -p tsconfig.json`), serves `api/index.mjs` (which imports `../dist/app.js` and `../dist/config/mailer.js`), and sets `maxDuration: 30` seconds.

1. Open the **backend Vercel project** → **Settings → Environment Variables**.
2. Set the variables from section 3 for **Production** (and Preview/Staging separately if desired — use a separate App Password or restrict sending).
   - Explicitly confirm `EMAIL_PROVIDER=smtp` (old projects may have `EMAIL_PROVIDER=resend`).
   - Explicitly confirm `SMTP_PORT=465` and `SMTP_SECURE=true` (local `.env` previously used `587`; do not assume Vercel matches local).
   - Confirm `SMTP_USER` is `zavrenosupport@gmail.com` and `SMTP_PASS` is a current App Password for that exact account (App Passwords are per-account and stop working if the password is changed).
   - Confirm `NODE_ENV` is `production` for the Production environment (Zod startup URL checks only run when `NODE_ENV=production`).
   - Confirm `APP_BASE_URL=https://www.zavrenowears.com` and `FRONTEND_URL=https://www.zavrenowears.com` (optionally `,https://zavrenowears.com`) — **never** `http://localhost:3000` copied from a local `.env` or `.env.example`. Also confirm `OTP_HASH_SECRET` and `CRON_SECRET` satisfy production Zod checks.
   - Why emails previously contained `http://localhost:3000/track-order`: `storeBaseUrl()` previously accepted any `http://` URL from `APP_BASE_URL`/`FRONTEND_URL` (and `APP_BASE_URL` Zod schema allows `http://localhost:3000` whenever `NODE_ENV !== 'production'`), and `auth.service.ts` built reset links from the same unvalidated strings. Now every email link resolves through one validated HTTPS-only resolver (`storeBaseUrl()` in `src/templates/email.ts`) that rejects localhost, `127.0.0.1`, private IPs, and non-HTTPS schemes in **every** `NODE_ENV` and falls back to `https://www.zavrenowears.com`.
3. **Redeploy the backend** after changing environment variables. Vercel only applies env changes to new deployments.
4. Open Vercel **Logs / Observability** and filter for `[mail]`. Look for `outcome: "smtp_verify_ok"` on cold start.

### Where order emails fit in the request lifecycle

- **OTP and password-reset emails** are sent inline via `sendMail` **before** the API call returns. If `sendMail` throws, the newly created OTP challenge is deleted by `auth.service.ts` / `checkout.service.ts` so an undelivered code cannot be used (anti-enumeration behavior for forgot-password is preserved).
- **Order and payment emails** are written to the MongoDB `EmailOutbox` **inside the order transaction**, then attempted **after commit** via `Promise.allSettled` (`processEmailOutboxEvent`). This means an order can succeed even if SMTP is temporarily unreachable, and a rollback never emails a customer about an order that does not exist.
- **Outbox retries:**
  - Each outbox item can be attempted up to `MAX_ATTEMPTS = 6` times, with backoff delays of **1 min, 5 min, 15 min, 1 h, 6 h** between attempts. Stale locks expire after `LOCK_MS = 60 s`.
  - Permanent failures (auth failure `EAUTH`/`EMAIL_DELIVERY_PERMANENT`, `EMAIL_NOT_CONFIGURED`, invalid recipient `EMAIL_INVALID_RECIPIENT`, invalid subject/body `EMAIL_INVALID_MESSAGE`, 5xx SMTP rejections) are marked `failed` immediately without burning retry attempts.
  - Temporary failures (`EMAIL_DELIVERY_RETRYABLE`, 4xx codes, timeouts, connection drops) are rescheduled with `lastErrorCode` only (never raw error messages).
  - Outbox sends pass the stable `eventKey` (e.g. `order:<id>:status:<n>`, `order:<id>:customer_confirmation`, `order:<id>:payment-confirmed`) as `idempotencyKey`, which produces a **deterministic RFC `Message-ID`** across retries.

---

## 6. Outbox scheduling on Vercel (required for reliable retries)

`Backend/vercel.json` intentionally has **no `crons` block** right now.

- `src/server.ts` has a background 60-second `setInterval` draining `processEmailOutboxBatch(5)`, **but** `src/server.ts` only runs on a long-lived Node server (`npm start` / local dev). It does **not** run on Vercel serverless functions.
- On Vercel, immediate post-commit `processEmailOutboxEvent` handles the happy path. If an immediate send fails and stays `pending`, nothing drains it again until `/api/v1/internal/email-outbox` is invoked.

### Endpoint

- **Path:** `/api/v1/internal/email-outbox` (mounted under `/api/v1/internal` in `src/app.ts`)
- **Methods:** `GET` or `POST` (Vercel Cron calls `GET` with `Authorization: Bearer $CRON_SECRET` automatically when `CRON_SECRET` is set; external schedulers may use either method with the header)
- **Auth:** `Authorization: Bearer <CRON_SECRET>` (verified with SHA-256 + `crypto.timingSafeEqual`; returns `401` otherwise, `Cache-Control: no-store` on all responses)
- **Batch size:** Each invocation calls `processEmailOutboxBatch(1)` — it processes **at most 1 claimed outbox item per HTTP request**. This is deliberate on serverless to stay well inside the 30 s function budget and to pace Gmail sending.

### Recommended: external 1-minute cron (works on Vercel Hobby)

Vercel Hobby accounts can only run cron jobs **once per day** (and at most 2 cron jobs). For transactional email retries, use an external scheduler (cron-job.org, a GitHub Actions scheduled workflow, Cloudflare Workers Cron Triggers, etc.) hitting the endpoint **every 1–5 minutes**:

```http
GET https://www.zavrenowears.com/api/v1/internal/email-outbox
Authorization: Bearer <CRON_SECRET>
```

(Or hit the backend deployment domain directly — note the storefront `vercel.json` proxies `/api/:path*` to the backend origin, so both hostnames reach the same handler.)

Operational notes:
- At 1 request/minute you stay comfortably below the global `/api` rate limit (`300` requests per `15` minutes per IP) and CSRF rules (GET is exempt; Bearer header satisfies POST).
- Each run handles 1 backlog item, so a backlog drains at up to ~1 item/min on a 1-minute schedule without hammering Gmail.
- Store `CRON_SECRET` only in the scheduler's secret settings — never hardcode it into a public repository workflow file.

### Optional: Vercel Cron (Pro plan for per-minute schedules)

If on Vercel Pro (or only needing daily/infrequent retries on Hobby), you may add to `Backend/vercel.json`:

```json
"crons": [
  { "path": "/api/v1/internal/email-outbox", "schedule": "* * * * *" }
]
```

Vercel automatically sends `Authorization: Bearer $CRON_SECRET` on cron requests when `CRON_SECRET` is set in the project environment. Remember `crons` config changes also require a redeploy.

---

## 7. Emails sent and templates

All templates share one responsive, table-based layout (`src/templates/email.ts`) with inline CSS, Outlook MSO conditional wrappers, a 620px mobile media query, `role="presentation"`, the white ZAVRENO logo from `https://www.zavrenowears.com/assets/brand/zavreno-logo-white.png` (`alt="ZAVRENO"`), official site footer link, copyright line, and a `mailto:` support link. Every HTML email also includes a plain-text version containing the same facts and URLs. There are **no** unsubscribe links, `List-Unsubscribe` headers, or fake tracking numbers (these are transactional messages, not marketing lists).

| Event | Function / entry point | Timing & contents |
| --- | --- | --- |
| Registration OTP | `sendEmailVerificationOtpEmail` | 6-digit code, `Valid for 10 minutes`, `Do not share this code` security notice. |
| Checkout OTP | `sendCheckoutOtpEmail` | 6-digit code, `Valid for 5 minutes`, order auto-placement explanation. |
| Password reset | `sendPasswordResetEmail` | HTTPS-safe reset URL button + plain-text URL, 30-minute validity note; `javascript:` or invalid URLs are suppressed. |
| Password reset confirmation | `sendPasswordResetConfirmationEmail` | Confirms password was changed, advises securing account if unrecognized. |
| Welcome email | `sendWelcomeEmail` | Sent after registration (non-blocking failure handling in `auth.service.ts`). |
| Order placed / confirmed (customer) | `sendOrderConfirmationEmail` | Distinct `order received` (`order_placed`) vs `order confirmation` (`confirmed`) subjects and copy. Item table (title, color, size, qty, unit price), subtotal, discount (when >0), shipping fee, total, payment method/status, shipping address, tracking link. |
| Admin new order | `sendAdminNewOrderEmail` | Goes to `ORDER_NOTIFICATION_EMAIL` when enabled/configured. |
| Order status update (customer) | `sendOrderStatusEmail` | Dedicated subjects/headings/body copy for `order_placed`, `confirmed`, `processing`, `packed`, `shipped`, `out_for_delivery` (COD cash-preparation note when payment is pending), `delivered`, `cancelled`, plus a defensive `rejected` template and a safe fallback for unknown statuses. Courier/tracking rows only appear when a real `trackingNumber` snapshot exists and the status uses the tracking CTA. `cancelled` makes **no refund promises**. |
| Payment confirmation | `sendPaymentConfirmationEmail` | Sent once on COD `confirmPaymentReceived` after delivery (`payment received`, amount, payment method). |

Tracking CTA links point to `${storeBaseUrl()}/track-order` = `https://www.zavrenowears.com/track-order` in production (never with customer phone numbers in query strings — customers look up orders on the Track Order page using order number + phone). All customer/admin page links (`/track-order`, `/login`, `/admin/orders`, `/reset-password?...`, header/footer site links) are built with `storeBaseUrl()` / `storePageUrl()` from `src/templates/email.ts` and only emit validated `https://` public origins. Plain-text bodies carry the same action URLs as the HTML buttons.

> Note on statuses: the admin `Order` status enum currently includes `order_placed, confirmed, processing, packed, shipped, out_for_delivery, delivered, cancelled`. There is no `rejected` order status in the schema today (`rejected` email copy is defensive only; admin rejection of an order uses `cancelled`).

---

## 8. Retries, duplicate prevention, and what `Message-ID` does

`sendMail` enforces an overall **24-second** in-call time budget (fits inside Vercel's `30s` `maxDuration` alongside normal DB work, though cold starts consume part of it). Each attempt gets an `AbortSignal` timeout bounded by the remaining budget (capped at 20 s, minimum 1 s). It attempts **at most 3 attempts total** (initial + up to 2 in-call retries, with `300 ms` and `600 ms` exponential backoff sleeps). A retry is skipped if starting it after its backoff would leave less than 3 seconds of in-call budget remaining.

Nodemailer 10.x behavior matters here: socket-level errors always report `command: 'CONN'` regardless of which SMTP stage the session had reached, and socket timeouts after `DATA` can happen **after Gmail already accepted the message**. Therefore `classifySmtpError` separates three cases:

1. **Provably pre-acceptance / temporary failures → retried in-call (max 2 retries):**
   - SMTP `4xx` reply codes (`421`, `450`, `451`, `452`, etc. — including `EENVELOPE`/`EMESSAGE` with a 4xx `responseCode`) except session-state `503` handling: `503` (`smtp_session_state`) is treated as temporary and retried in-call.
   - TCP/DNS setup failures before SMTP dialogue: `ECONNREFUSED`, `EHOSTUNREACH`, `ENETUNREACH`, `EAI_AGAIN`, `ENOTFOUND`, `EDNS` (in `code` or `originalCode`).
   - `ETIMEDOUT` with `timeoutType` of `CONNECT_TIMEOUT`, `GREETING_TIMEOUT`, or `UPGRADE_TIMEOUT` (phase timers only run before AUTH/envelope).
   - `EPROTOCOL` during `EHLO`/`HELO`/`LHLO`/`STARTTLS`/`CONN`.
   - Connection drops (`ECONNECTION`, `ECONNRESET`, `ESOCKET`, `EPIPE`) **only** when `command` is `EHLO`/`HELO`/`LHLO`/`STARTTLS` or starts with `AUTH` (before message DATA).
2. **Ambiguous post-acceptance failures → NEVER retried in-call:**
   - `ETIMEDOUT` with `SOCKET_TIMEOUT` or missing `timeoutType`.
   - Connection closed/reset on `command: 'CONN'` or `'DATA'` (Nodemailer labels socket drops `CONN` even mid-DATA, so a bare `ECONNECTION` on `CONN` is treated as ambiguous).
   - `EABORT` / `AbortError` (our in-call budget timer or signal abort).
   - These throw `EMAIL_DELIVERY_RETRYABLE` (`retryable: true`) with `deliveryState: "unknown_acceptance"`.
     - For **order emails**, the durable outbox retries later (minute-scale backoff) with the **same deterministic `Message-ID`**. This prevents rapid double-sends inside one request. Residual risk: if Gmail accepted the first message and only the final response was lost, a later outbox retry can still result in a second copy (Gmail does not deduplicate by `Message-ID` alone). This trade-off is documented and accepted to avoid losing order confirmations.
     - For **OTPs and password reset emails**, they are not placed in the email outbox: `sendMail` throwing triggers the existing caller cleanup (challenge deleted, generic response for forgot-password). A user who receives the code anyway simply cannot use a deleted challenge, or can request a new one after cooldown.
3. **Permanent failures → never retried (`EMAIL_DELIVERY_PERMANENT`, `retryable: false`):**
   - Auth errors (`EAUTH`, `ENOAUTH`, `EOAUTH2`, `ECONFIG`, 535).
   - Non-`503` SMTP `5xx` (`responseCode` 500–599 other than 503) — e.g. `550` mailbox does not exist, `551`, `552` message too large, `553` domain/name rejected.
   - `EENVELOPE` without a 4xx code, message format errors (`EMESSAGE`, `ESTREAM`, `EFILEACCESS`, `EURLACCESS`, `EFETCH`, `EMAXRECIPIENTS`), TLS failures (`ETLS`, `EREQUIRETLS`), non-setup `EPROTOCOL`, and any unrecognized error code (`unknown_error`).
   - Local pre-send validation errors never touch SMTP and never retry:
     - `EMAIL_INVALID_RECIPIENT` (HTTP 400): recipient is not a single clean email address — rejects CRLF/control characters (checked **before** trimming), whitespace, `,` `;` `<` `>` `"` `\` `(` `)` `[` `]` (no `Name <...>` syntax, no multi-recipient lists), missing `@`, local part >64 chars or leading/trailing/double dots, domain without a dot, or total length >254 chars. `customer@example.test` is valid; `user@localhost` is not.
     - `EMAIL_INVALID_MESSAGE` (HTTP 400): subject is empty/whitespace, >200 chars, or contains CR/LF/tabs/C0 control characters or `0x7F` (header-injection defense); or `html` is missing/empty/non-string.
     - `EMAIL_NOT_CONFIGURED` (HTTP 503): `SMTP_HOST`, email-shaped `SMTP_USER`, or non-blank `SMTP_PASS` missing (or Resend config missing when `EMAIL_PROVIDER=resend`).
   - A resolved Nodemailer response with `accepted: []` (or non-array `accepted`) is also treated as `EMAIL_DELIVERY_PERMANENT`.

`AppError` objects thrown by `sendMail` carry **only** static human messages and safe `details`: `{ retryable, category, smtpCode?, responseCode? }` — never the raw SMTP `response`, stack-bearing `cause`, recipient address, or credentials. This matters because `src/middleware/errors.ts` logs the full `Error` object via `console.error('[error]', err)` on HTTP status ≥500.

---

## 9. Privacy-safe structured logs

`mailer.ts` emits one-line JSON strings prefixed with `[mail] ` on `console.info` (acceptance / verify ok) and `console.warn` (retries, failures, verify skipped/failed):

Example (real format from local verification):

```text
[mail] {"timestamp":"2026-12-28T11:30:15.912Z","event":"email.verify","outcome":"smtp_verify_ok","deliveryState":"smtp_session_verified_not_delivery_proof","eventType":"transport_verify","recipient":null,"attempt":1,"provider":"smtp","smtpStatus":null,"smtpCode":null,"category":"verify_ok","messageId":null}
```

Fields:
- `timestamp`, `event` (`email.send` / `email.verify`), `outcome` (`smtp_accepted`, `smtp_retry_scheduled`, `smtp_failed`, `rejected_local`, `email_not_configured`, `smtp_verify_ok`, `smtp_verify_failed`, `verify_skipped_not_configured`).
- `deliveryState`:
  - `smtp_accepted_inbox_unknown` — Gmail returned SMTP `250` acceptance for our recipient(s). **Not** proof of inbox delivery.
  - `smtp_session_verified_not_delivery_proof` — `transporter.verify()` authenticated the SMTP session. **No email was sent.**
  - `not_accepted` — failure known not to have been accepted by Gmail (e.g. `535` auth, `550` recipient rejection, or pre-acceptance 4xx/connect failures including after exhausting in-call attempts), or local validation, or unconfigured mailer.
  - `unknown_acceptance` — specifically categories `ambiguous_timeout`, `connection_lost`, or `timeout_budget`: socket timeout, connection drop at an indeterminate session stage (`command: CONN`/`DATA`), or budget abort after sending began; Gmail may or may not have accepted it.
- `eventType`: sanitized explicit event type passed by `email.service.ts` (e.g. `registration_otp`, `checkout_otp`, `order_status`, `order_placed`, `password_reset`, `staging_smoke_test`), or derived from `idempotencyKey` when `eventType` is omitted. Must match `[a-zA-Z0-9_.:-]{1,64}` or a fallback is used.
- `recipient`: masked — first character of local part + `***@` + domain (e.g. `c***@example.test`). Never the full address.
- `attempt` (1-based SMTP attempt number; `0` for pre-SMTP local rejections/unconfigured checks), `provider` (`smtp` or `resend`), `smtpStatus` (numeric `responseCode` or parsed leading `response` status code, or `null`), `smtpCode` (normalized `E...` error code from Nodemailer such as `EAUTH`/`ETIMEDOUT`, or `null`), `category` (classification label such as `accepted`, `smtp_4xx`, `smtp_5xx`, `auth_failed`, `ambiguous_timeout`, `connection_lost`, `timeout_budget`, `recipient_rejected`, `invalid_recipient`, `invalid_message`, `not_configured`), and `messageId` (our RFC `Message-ID` or Nodemailer's returned ID, `null` for non-send checks).

**Never logged by `mailer.ts`:** `err.message`, `err.response`, `err.stack`, SMTP reply strings, subject lines, HTML/text bodies, OTP codes, reset tokens, URLs with tokens, `SMTP_PASS`, or full recipient addresses.

Other server logs (`morgan` request logging, `auth.service.ts` welcome-email catch, `server.ts` outbox loop catch) log request metadata, static text, or `{ name, code }` only — they do not log OTPs or `SMTP_PASS`.

---

## 10. Current DNS and domain facts (`zavrenowears.com`)

Verified live DNS records for `zavrenowears.com` (nameservers on Hostinger DNS parking `horizon.dns-parking.com` / `orbit.dns-parking.com`):

| Record | Current value | Consequence for email |
| --- | --- | --- |
| MX | `.` (**RFC 7505 Null MX**) | `zavrenowears.com` explicitly declares it receives **no email**. Any `@zavrenowears.com` address (e.g. `care@` or `support@zavrenowears.com`) **bounces** if emailed or replied to. |
| SPF (TXT at apex) | `v=spf1 -all` | Authorizes **zero** servers to send email claiming to be from `@zavrenowears.com`. Any `MAIL FROM` / `From:` domain of `zavrenowears.com` fails SPF. |
| DKIM (`gmail._domainkey` or domain selector) | Not published | No domain-level DKIM signing exists for `zavrenowears.com`. |
| DMARC (`_dmarc` TXT) | `v=DMARC1; p=reject` | Domain DMARC policy **rejects** messages failing domain alignment. Do not send `From: ...@zavrenowears.com` — recipients will reject them. |
| `google-site-verification` TXT | Present | Google Search Console ownership verification only (does not configure Gmail sending or Workspace). |
| Logo URL | `https://www.zavrenowears.com/assets/brand/zavreno-logo-white.png` → HTTP `200` `image/png` | Logo image loads over HTTPS. |

### What this means today

1. **Keep `From` on `@gmail.com`** (`SMTP_USER=zavrenosupport@gmail.com`). When Gmail sends from `zavrenosupport@gmail.com`, Gmail signs with **`gmail.com` DKIM** and passes **`gmail.com` SPF**, so `Authentication-Results` passes for the `gmail.com` domain and DMARC alignment for `@gmail.com`.
2. **Do NOT** configure `From: ...@zavrenowears.com` through consumer Gmail (`smtp.gmail.com`). Gmail will either rewrite the From back to `zavrenosupport@gmail.com` (if not a verified send-as alias) or send unaligned mail that fails SPF (`-all`), has no DKIM for `zavrenowears.com`, and hits DMARC `p=reject`. Gmail's "Send mail as" external SMTP option also requires Gmail to verify a working mailbox on that domain via a confirmation email — impossible while MX is `.`.
3. **Never** use `@zavrenowears.com` addresses for `EMAIL_REPLY_TO`, `SUPPORT_EMAIL`, or `ORDER_NOTIFICATION_EMAIL` until real mailboxes and MX records exist. Replies and support emails to them will bounce.

### Inherent reputation limitations of consumer Gmail SMTP

Even when configured perfectly, sending from a free consumer `@gmail.com` address for a store at `zavrenowears.com` has unavoidable trade-offs:
- **Domain mismatch:** authenticated domain is `gmail.com`, but links in the email go to `zavrenowears.com`. Spam filters weigh brand/link-domain mismatch.
- **Free Gmail sender reputation & volume limits:** consumer Gmail accounts have rolling **24-hour sending limits** (historically up to ~500 recipients/day for free Gmail accounts, dynamically lowered for automated/scripted SMTP traffic and new/low-engagement accounts). Exceeding or approaching limits causes `421`/`450`/`452` deferrals or temporary account blocks (`454`/`535`-style throttling). Google does not publish exact dynamic thresholds.
- **Cold recipient inboxes:** OTP/security messages have high keyword density ("code", "verify", "password") and go to first-time recipients who have never emailed `zavrenosupport@gmail.com`. That naturally lands some fraction in Spam or Promotions regardless of SPF/DKIM/DMARC passing.
- **Use for transactional mail only.** Do not send newsletters, promotions, or bulk marketing through `zavrenosupport@gmail.com` SMTP — it damages account reputation for critical OTP/order mail and risks account suspension. Marketing campaigns belong on a dedicated ESP with a separate subdomain.

---

## 11. Manual verification steps (after deploying)

Do not treat `transporter.verify()` or SMTP `250` alone as proof that customers receive mail. Perform controlled end-to-end checks.

### A. Non-sending SMTP auth check (local)

From `Backend/` after `npm run build`:

```bash
node --input-type=module -e "const m = await import('./dist/config/mailer.js'); console.log('verify:', await m.verifyMailer({ force: true }));"
```

Expected: `[mail] {... "outcome":"smtp_verify_ok" ...}` and `verify: true`. **No email is sent.** (On Windows PowerShell, dotenv prints `◇ injected env ...` to stderr — harmless.)

### B. Staging smoke script (sends at most 1 controlled email only when you opt in)

`src/scripts/verifyStaging.ts` (`npm run verify:staging`) checks MongoDB staging transactions (`MONGODB_URI_STAGING` must differ from `MONGODB_URI`), Cloudinary, and mailer verification via `verifyMailer({ force: true })`. It only calls `sendMail` if `STAGING_TEST_EMAIL` is explicitly set:

```bash
# Without STAGING_TEST_EMAIL: verifies SMTP session only (sends zero emails).
MONGODB_URI_STAGING="mongodb+srv://..." npx tsx src/scripts/verifyStaging.ts

# With STAGING_TEST_EMAIL: sends ONE controlled test email after SMTP verify passes.
MONGODB_URI_STAGING="mongodb+srv://..." STAGING_TEST_EMAIL="you@your-test-domain.test" npx tsx src/scripts/verifyStaging.ts
```

(Note: this script also checks MongoDB and Cloudinary in the same run, so run it against staging config only.)

### C. Real end-to-end inbox tests (production or preview)

Use controlled test mailboxes you own on **at least two providers** (e.g. a Gmail address and an Outlook.com or other IMAP mailbox):

1. **Registration OTP:** register a new test account; record time, `eventType: "registration_otp"`, and `messageId` in Vercel `[mail]` logs. Check **Inbox (Primary and Promotions)** and **Spam/Junk**.
2. **Password reset:** trigger forgot-password on the test account; confirm the reset link points to `https://www.zavrenowears.com/reset-password?...`, opens correctly, and expires after 30 minutes. Check the same link in the plain-text part ("Show original" → plain text).
3. **Checkout OTP + Order flow:**
   - Place a COD test order with checkout OTP. Verify `order received` confirmation arrives once.
   - In admin, move the order through `confirmed` → `processing` → `packed` → `shipped` (enter a real tracking number + courier) → `out_for_delivery` → `delivered`. Verify each customer status email arrives once, shows the right status, shows tracking only when provided, and links to `/track-order`.
   - Confirm COD payment on a delivered order → confirm `payment received` email arrives once.
   - Cancel a separate test order from admin → confirm `cancelled` email arrives once and makes no unverified refund promises.
4. **"Show original" / authentication headers check:**
   - In Gmail web: open the message → three-dot menu → **Show original**.
   - Confirm:
     - `From:` is `ZAVRENO Support <zavrenosupport@gmail.com>`.
     - `Message-ID:` matches the `messageId` in your `[mail]` logs (or a Gmail-rewritten Message-ID consistent with Gmail sending).
     - `Authentication-Results:` shows `spf=pass` (domain `gmail.com`), `dkim=pass` (domain `gmail.com`), `dmarc=pass` (`header.from=gmail.com`).
   - If a message landed in Spam **despite** `spf=pass dkim=pass dmarc=pass`, it is a reputation/content/engagement placement decision by the receiving provider, not a missing DNS authentication record.
5. **Reply-To and support links:** reply to a test email — it must go to `zavrenosupport@gmail.com`. Click the footer/support link — it must open `mailto:zavrenosupport@gmail.com` (never `@zavrenowears.com`).
6. **Gmail Sent folder:** log in to `zavrenosupport@gmail.com` in a browser and check **Sent**. Messages accepted by Gmail SMTP appear in Sent. If an email is in Sent and you have the `250` log line, Gmail accepted it; if the recipient did not get it, check their Spam/Promotions tabs and look for a bounce message sent back to `zavrenosupport@gmail.com` inbox.
7. **Outbox scheduler check:**
   - Call `GET https://www.zavrenowears.com/api/v1/internal/email-outbox` with the Bearer `CRON_SECRET` — expect HTTP 200 JSON `{ ok: true, data: { acceptedByProvider, retried, permanentlyFailed } }` (exact wrapper per `ok()` helper).
   - Call without the header — expect HTTP `401`.
   - In Vercel function logs, confirm the external scheduler's requests return 200 every minute (not `401` or `429`).

---

## 12. Troubleshooting

| Symptom / `category` in `[mail]` log | Likely cause | Fix |
| --- | --- | --- |
| `category: "auth_failed"`, `smtpStatus: 535` | Wrong password, account password used instead of App Password, App Password revoked, 2FA disabled, or password recently changed. | Generate a new App Password for `zavrenosupport@gmail.com`, set `SMTP_PASS` in Vercel, redeploy. |
| `[env] SMTP email is incomplete...` or `EMAIL_NOT_CONFIGURED` | `SMTP_USER` or `SMTP_PASS` empty, or `SMTP_HOST` empty, or `EMAIL_PROVIDER` set to `resend` with empty `EMAIL_API_KEY`. | Set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_USER`, `SMTP_PASS` and redeploy. |
| App fails to boot in production with `SMTP_SECURE` Zod message | Port `465` paired with `SMTP_SECURE=false`, or `587` paired with `SMTP_SECURE=true`, or invalid `SMTP_SECURE` string. | Use `465` + `true` (recommended) or `587` + `false`. |
| `category: "smtp_5xx"`, `smtpStatus: 550` | Recipient mailbox does not exist or rejected delivery. `EMAIL_DELIVERY_PERMANENT`. | Expected for typo'd/dead customer addresses; customer must update email. Never retry-loop. |
| `category: "ambiguous_timeout"` or `"connection_lost"` with `deliveryState: "unknown_acceptance"` | Socket timed out or closed during/after `DATA`. Gmail may already have the message. | Not retried in-call. Order emails retry via outbox with same `Message-ID`. Check logs/Sent folder; do not immediately re-fire manual orders. |
| `category: "smtp_4xx"` (`421`/`450`/`451`/`452`) | Gmail greylisting/rate limiting or rolling 24h quota pressure. | Automatic in-call retries (300 ms, 600 ms) then outbox backoff (1m → 6h). Reduce OTP resend abuse and check consumer Gmail daily quota. |
| Outbox items stuck in `pending` on Vercel while immediate sends failed | External scheduler not configured (no Vercel `crons` in `vercel.json`), or `CRON_SECRET` mismatch (`401`). | Set matching `CRON_SECRET` in Vercel and in external cron; schedule every 1–5 minutes to `/api/v1/internal/email-outbox`. |
| Customer replies or clicks support link and it bounces | `SUPPORT_EMAIL` or `EMAIL_REPLY_TO` set to `@zavrenowears.com` (null MX). | Point both to `zavrenosupport@gmail.com` (or another real working mailbox). |
| OTP works locally but fails in production DB lookup | Missing/weak `OTP_HASH_SECRET` in Vercel (`env.ts` would block boot if Zod failed) or changing `OTP_HASH_SECRET` invalidates outstanding OTP hashes. | Keep `OTP_HASH_SECRET` stable once set in production; do not rotate casually without expecting in-flight OTPs to invalidate. |

---

## 13. Security rules (non-negotiable)

- **Backend only:** `SMTP_PASS`, `OTP_HASH_SECRET`, `CRON_SECRET`, `EMAIL_API_KEY` never go in `frontend/`, never use `VITE_` prefix, and never get committed to git (`.env` is gitignored).
- **OTP security preserved (unchanged business logic):**
  - Cryptographic random 6-digit OTP generation.
  - OTPs stored only as **HMAC-SHA256 hashes** keyed with `OTP_HASH_SECRET` — never stored in plaintext, never logged, never emailed after creation except inside the single email body.
  - Expiry: 10 minutes for registration OTP, 5 minutes for checkout OTP, 30 minutes for password reset tokens.
  - Maximum verification attempts (registration OTP max 5 attempts), resend cooldown (60 s) and checkout resend caps (`MAX_CHECKOUT_RESENDS = 5`), send locks preventing concurrent duplicate sends, separate per-IP route rate limiters per OTP flow (auth 10 / checkout send 20 / checkout verify 20 per 10 min outside test), plus DB-backed per-email and per-IP quotas.
  - Challenge consumed (invalidated) on successful verification; single-use (no OTP reuse).
  - New challenge **deleted** if email delivery fails, preventing usable codes that were never delivered.
  - Forgot-password uses anti-enumeration responses (same generic success response whether or not the account exists, and on send failure after cleaning up the challenge).
- **Order integrity preserved:** Orders and outbox records commit atomically in a MongoDB transaction; outbox delivery runs post-commit; duplicate orders prevented by `CheckoutIntent` locks; order status transitions enforce valid transitions (no reopening `cancelled`, no cancelling `delivered`, stock restored once on cancel, COD payment confirmation only when `delivered` and queued once).
- **Header injection defenses:** single-recipient strict validation (raw CRLF/NUL rejected before trimming), strict `EMAIL_FROM_NAME` validation, subject CRLF/C0-control length checks, `disableFileAccess` and `disableUrlAccess` enabled in Nodemailer so a crafted template can never attach local files or fetch remote URLs server-side, and HTML escaping on customer-controlled fields (`customerName`, addresses, item titles, courier name).
- **SSRF / token safety:** reset links and tracking URLs only rendered when `http:`/`https:` (`safeUrl`) and base URL comes from configured env, not user input.

---

## 14. Future migration to domain-authenticated email (`@zavrenowears.com` or subdomain)

Moving From to your own domain improves brand alignment (SPF/DKIM/DMARC domain matches `zavrenowears.com` link URLs) and removes consumer-Gmail 500/day limits **only if done in the right order**. Do **not** change `From` first.

### Step-by-step checklist

1. **Decide the sending identity.**
   - Option A: **Google Workspace** on `zavrenowears.com` (paid mailboxes on your domain; still subject to Workspace per-user limits but domain-aligned DKIM).
   - Option B (often better for transactional scale): a dedicated transactional ESP (e.g. Resend, Postmark, Amazon SES, SendGrid) on a **subdomain** such as `mail.zavrenowears.com` or `noreply.zavrenowears.com`, keeping marketing separate on another subdomain. Subdomains isolate reputation from the main storefront domain.
2. **Establish real mailboxes and MX (if receiving replies at that domain/address).**
   - Buy/activate mailboxes (Google Workspace or your provider's forwarding/inbox service).
   - **Remove the Null MX `.`** at `zavrenowears.com` and publish the real MX records from your mail provider (e.g. Google's MX records). Never remove MX without adding replacement MX unless the domain intentionally stays receive-disabled (and then keep replies going to `zavrenosupport@gmail.com` via `Reply-To`).
3. **Fix SPF carefully (exactly one SPF TXT record per domain/subdomain).**
   - Replace `v=spf1 -all` only after inventorying every legitimate sender for that domain.
   - For Google Workspace: `v=spf1 include:_spf.google.com ~all` (or `-all` after verifying no other services send for the domain). For a subdomain ESP, publish the ESP's exact SPF policy on that subdomain's TXT record.
   - Never stack multiple `v=spf1 ...` TXT records on the same name — that causes SPF `permerror`.
4. **Publish DKIM and turn on signing.**
   - **Google Workspace:** Admin console → Apps → Google Workspace → Gmail → Authenticate email → generate 2048-bit DKIM key → publish the TXT record at `google._domainkey` (or selector shown) → click **Start authentication**.
   - **ESP:** add the DKIM CNAME/TXT records they provide and verify in their dashboard.
5. **Enforce DMARC on an aligned domain.**
   - Keep `_dmarc` `v=DMARC1;` but add a real reporting address that exists (`rua=mailto:dmarc@...` only on a mailbox you actually control and that can receive mail — remember `@zavrenowears.com` bounces until step 2 is complete).
   - Once SPF **and** DKIM align and pass on real test sends, move gradually `p=quarantine` → `pct=100` → `p=reject` if desired. Keep alignment (`aspf=r` / default relaxed is fine when domains match).
6. **Verify before switching application config.**
   - Send controlled test messages to Gmail and non-Gmail accounts; run "Show original" and confirm `spf=pass` and `dkim=pass` with `domain=zavrenowears.com` (or your subdomain) and `dmarc=pass` with `header.from` aligned to that domain.
7. **Switch code env vars (only after verification passes).**
   - For Google Workspace SMTP: `SMTP_USER=support@zavrenowears.com`, `SMTP_PASS=<Workspace App Password>`, `EMAIL_FROM_NAME=ZAVRENO Support`, `EMAIL_REPLY_TO=support@zavrenowears.com`, `SUPPORT_EMAIL=support@zavrenowears.com`. Because our mailer pins SMTP `From` to `SMTP_USER`, this is a pure env change (no code edit needed).
   - For an ESP on a subdomain: configure `EMAIL_PROVIDER=resend` (existing legacy branch with `EMAIL_API_KEY` and `EMAIL_FROM_ADDRESS`) or add a dedicated transport configuration in a planned change — note our default `smtp` branch pins From to `SMTP_USER`, which is your authenticated SMTP username, so check alignment before pointing `SMTP_HOST` at an ESP whose SMTP username differs from your desired From address.
   - Update outbox/reply expectations, monitor Spam placement and DMARC reports for 2–4 weeks, and warm the domain gradually with real transactional volume before any marketing sends.

---

## 15. What is tested vs. what still requires manual action

**Verified in code and automated tests (mocked SMTP only — never real emails or production DB):**
- Transport options (`465`/`587`, implicit TLS vs forced STARTTLS, TLSv1.2 minimum, timeouts, `disableFileAccess`/`disableUrlAccess`, App Password space stripping on Gmail hosts only).
- Sender pinning to `SMTP_USER`, Reply-To and support fallbacks, `EMAIL_FROM_NAME` sanitization.
- Strict single-recipient and subject/header-injection validation before SMTP calls.
- In-call retry classification: retries on 4xx/pre-connect failures, never retries ambiguous socket timeouts/drops or permanent 5xx/auth errors; `deliveryState` values; deterministic `Message-ID` per `idempotencyKey`.
- Privacy-safe single-line JSON `[mail]` logs (verified not to leak OTP, password, email body, recipient full address, or raw SMTP error `response`/`message`).
- `verifyMailer()` non-fatal behavior, caching, and concurrent deduplication.
- Status-specific templates, escaping, plain-text link parity, absence of unsubscribe/refund-fabrication/tracking fabrication, and support links.
- Production email URL safety (`tests/email-production-urls.test.ts`): with `NODE_ENV=production` and valid HTTPS config, every HTML `href`/`src` and plain-text URL across all transactional templates uses `https://www.zavrenowears.com` (`https://www.zavrenowears.com/track-order` for tracking) and contains zero localhost/loopback/private-IP/`http://` links; regression tests prove misconfigured `APP_BASE_URL`/`FRONTEND_URL` (`http://localhost:3000`, `http://127.0.0.1:5173`, private IPs, non-HTTPS `APP_BASE_URL` in non-`production` `NODE_ENV`) never leak localhost links into any email, including `forgotPassword` reset links.
- Opt-in legacy Resend branch still passes its tests and is never auto-fallback.

**Verified manually against live Gmail SMTP (no email sent):**
- `transporter.verify()` / `verifyMailer({ force: true })` succeeds against `smtp.gmail.com:465` (`secure:true`) and `smtp.gmail.com:587` (`secure:false` + STARTTLS) with `zavrenosupport@gmail.com` and its App Password.

**Still requires manual configuration by an operator (not done by code changes):**
- Setting/updating Vercel production env vars (`SMTP_PORT=465`, `SMTP_SECURE=true`, `EMAIL_PROVIDER=smtp`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO`, `SUPPORT_EMAIL`, `APP_BASE_URL`, `OTP_HASH_SECRET`, `CRON_SECRET`) and redeploying.
- Configuring an external 1–5 minute cron hitting `/api/v1/internal/email-outbox` with `CRON_SECRET` (or Vercel Cron on a compatible plan).
- Confirming Google Account security settings (2-Step Verification stays on, App Password not revoked) and monitoring consumer Gmail quota.
- Performing real multi-provider inbox placement tests (section 11C). None of those tests can guarantee inbox delivery for every customer.

---

## 16. Pre-existing application gaps (outside this email fix, intentionally unchanged)

Documenting these so operators do not confuse them with SMTP delivery failures:

- **Customer self-cancel button:** `frontend/src/pages/storefront/OrderConfirmationPage.tsx` calls `POST /orders/my/:id/cancel`, which does not exist in `Backend/src/routes/order.routes.ts`. Customers cannot self-cancel through that button today (and therefore receive no cancellation email from it); **admin** order cancellation works and triggers the cancellation email.
- **Contact form:** `POST /api/v1/contact` saves a `ContactMessage` in MongoDB only — it does **not** send an email notification to support. Staff must check the database/admin area for contact messages.
- **Reviews `rejected` vs orders:** `rejected` exists on reviews, not on order status. Order rejection by staff is `cancelled`.
- **Local `.env` vs production secrets:** local `Backend/.env` does not need `CRON_SECRET` or a strong `OTP_HASH_SECRET` for tests, but both are mandatory in `NODE_ENV=production` and enforced at startup by Zod.
