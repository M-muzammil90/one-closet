# ZAVRÉNO Transactional Email Setup (Resend SMTP + Nodemailer)

## 1. Resend SMTP Configuration

Configure these environment variables in `Backend/.env` (local) and Vercel Project Settings (production):

```env
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS=<RESEND_SMTP_PASSWORD>
EMAIL_FROM_NAME=ZAVRÉNO Support
EMAIL_FROM_ADDRESS=support@zavrenowears.com
EMAIL_REPLY_TO=zavrenosupport@gmail.com
SUPPORT_EMAIL=zavrenosupport@gmail.com
APP_BASE_URL=https://www.zavrenowears.com
CRON_SECRET=<32+_CHAR_RANDOM_SECRET>
```

- `SMTP_USER` must remain `resend` for Resend SMTP.
- `EMAIL_FROM_ADDRESS` must be a verified domain sender (`support@zavrenowears.com`). `onboarding@resend.dev` is rejected in `NODE_ENV=production`.
- Port `465` enforces implicit TLS (`secure: true`, `tls.minVersion: 'TLSv1.2'`). Port `587` enforces `requireTLS: true` (`SMTP_SECURE=false`).
- Gmail SMTP (`smtp.gmail.com` with a full Gmail address in `SMTP_USER`) remains supported for local development or emergency rollback.

## 2. Architecture & Templates

- **Transport** (`Backend/src/config/mailer.ts`): Single reusable Nodemailer transporter (`pool: false` for serverless compatibility, `8s` connect/greeting timeouts, `12s` socket timeout, bounded in-call retries on transient 4xx/preconnect errors, structured privacy-safe `[mail]` JSON logs).
- **Templates** (`Backend/src/templates/email.ts`, `Backend/src/services/email.service.ts`): Responsive table-based HTML + plain-text alternatives for:
  - Registration OTP (`registration_otp`, 10-minute expiry)
  - Welcome email (`welcome`)
  - Password reset link (`password_reset`, 30-minute expiry) & confirmation (`password_reset_confirmation`)
  - Checkout OTP (`checkout_otp`, 5-minute expiry)
  - Order confirmation (`order_confirmation`) & admin new order alert (`admin_new_order`)
  - Order status & shipping updates (`order_status`, `payment_confirmation`)
  - Contact form support notification (`contact_support`)

## 3. OTP & Outbox Lifecycle

- **OTP Security**: CSPRNG 6-digit OTPs, HMAC-SHA256 hashed (`OTP_HASH_SECRET`), constant-time `hashesEqual`, 60s resend cooldown, max 5 attempts (atomic `$inc`), single-use atomic `consumedAt` claim, and `OtpRateLimit` per-email/per-IP quotas.
- **Email Outbox** (`Backend/src/models/EmailOutbox.ts`, `Backend/src/services/emailOutbox.service.ts`): Order confirmations, admin alerts, payment confirmations, and status updates are persisted with unique `eventKey` idempotency keys inside/alongside the order transaction. Email failures never roll back or duplicate orders.
- **Retries & Lock Recovery**: Up to 6 attempts with exponential backoff (`1m`, `5m`, `15m`, `1h`, `6h`) and `60s` processing locks to recover stale serverless invocations.

## 4. Vercel Serverless Cron Setup

- Endpoint: `GET /api/v1/internal/email-outbox` (or `POST`), authenticated via `Authorization: Bearer <CRON_SECRET>` (`timingSafeEqual`).
- Processes `1` outbox job per invocation to stay safely within Vercel serverless execution limits.
- **Hosting note**: Vercel Hobby plans restrict `vercel.json` `crons` to once-daily schedules; for sub-daily outbox draining on Hobby, trigger `GET https://<api-domain>/api/v1/internal/email-outbox` from an external cron scheduler (e.g., cron-job.org / GitHub Actions) with `Authorization: Bearer <CRON_SECRET>`. On Vercel Pro, you may add a `crons` entry in `Backend/vercel.json` (e.g. `*/5 * * * *`).

## 5. Deliverability & Testing

- `sendMail()` logs `deliveryState: "smtp_accepted_inbox_unknown"` on 250 OK. SMTP acceptance confirms handoff to Resend; it does not guarantee inbox placement (bounces/complaints/inbox placement depend on DNS SPF/DKIM/DMARC and recipient mailbox policies).
- Automated tests mock Nodemailer/SMTP (`npx vitest run` in `Backend/`) so real emails are never sent during CI/unit runs.
