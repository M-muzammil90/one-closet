# ZAVRÉNO Backend Master Audit Report

**Date:** 2026-12-28
**Scope:** Complete file-by-file audit of `d:\MUZAVE\Backend` (`src/`, `api/`, `tests/`, `.env.example`, `vercel.json`, `package.json`).

## 1. Problems Discovered & Fixes Implemented

| Severity | Area | Root Cause | Fix Implemented |
|---|---|---|---|
| **Critical** | `src/config/env.ts`, `src/config/mailer.ts` | `SMTP_USER` required an email address and `smtpSenderIdentity()` pinned `From` to `SMTP_USER`, crashing startup/tests when `SMTP_USER=resend` and breaking Resend SMTP (`smtp.resend.com`). | Updated `env.ts` and `mailer.ts` to default to Resend SMTP (`smtp.resend.com`, port `465`, `SMTP_SECURE=true`, `SMTP_USER=resend`), use `EMAIL_FROM_ADDRESS` (`support@zavrenowears.com`) for `From` and `Message-ID` domain, reject `onboarding@resend.dev` in production, and preserve Gmail SMTP for dev/rollback. |
| **High** | `src/services/email.service.ts`, `src/routes/contact.routes.ts` | `POST /api/v1/contact` persisted `ContactMessage` to MongoDB but sent no support notification email. | Added `sendContactSupportEmail()` using centralized `sendMail()` and wired it non-destructively into `POST /api/v1/contact`. |
| **High** | `src/app.ts` | CSRF middleware accepted `x-cart-token` on any `/api/v1/*` route, not just cart/checkout. | Restricted `x-cart-token` CSRF acceptance strictly to `/api/v1/cart*` and `/api/v1/checkout/*` routes (`403 CSRF_REQUIRED` elsewhere). |
| **Medium** | `Backend/.env.example` | Still documented Gmail SMTP defaults (`smtp.gmail.com`, `SMTP_USER=...@gmail.com`). | Updated `.env.example` to Resend SMTP defaults with placeholders only. |
| **Medium** | `tests/mailer-smtp.test.ts` | Still asserted Gmail-only defaults (`smtp.gmail.com` default host, `From` pinned to `SMTP_USER`). | Updated assertions for Resend SMTP defaults (`smtp.resend.com`, `user: 'resend'`, `EMAIL_FROM_ADDRESS`) while keeping Gmail dev fallback coverage. |

## 2. Modules Audited & Verified Intact
- **Serverless & Entry**: `src/app.ts`, `src/server.ts`, `api/index.mjs`, `vercel.json` (CORS, Helmet, compression, mongoSanitize, CSRF header guard, `/health`, `/robots.txt`, `/sitemap.xml`).
- **Auth & OTP**: `auth.service.ts`, `otpRateLimit.service.ts`, `middleware/auth.ts`, `utils/tokens.ts` (`HS256` pinned, atomic OTP attempt `$inc`, atomic `consumedAt` & refresh-token rotation).
- **Commerce & Inventory**: `product.service.ts`, `cart.service.ts`, `checkout.service.ts`, `order.service.ts`, `inventory.service.ts`, `utils/pricing.ts` (server-side pricing, price-change confirmation, concurrent stock & cancellation safety, standalone rollback).
- **Email Outbox**: `emailOutbox.service.ts`, `models/EmailOutbox.ts`, `routes/internal.routes.ts` (`CRON_SECRET` timing-safe auth, bounded 1-item batch, exponential backoff, stale lock recovery).
- **Media**: `routes/media.routes.ts`, `utils/mediaCleanup.ts` (magic-byte + MIME + 5 MB validation, `409 MEDIA_IN_USE` deletion protection).

## 3. Remaining Issues / Manual Deployment Requirements
- **Live Resend SMTP & Atlas staging smoke test**: Automated tests use mocked Nodemailer (`vitest`); live Resend SMTP (`SMTP_PASS`) and MongoDB Atlas replica-set transactions require configuring secrets in Vercel / staging and running `npm run verify:staging`.
- **Vercel Outbox Cron**: Hobby plans require an external scheduler hitting `GET /api/v1/internal/email-outbox` with `Authorization: Bearer <CRON_SECRET>`; Pro plans can add `crons` to `Backend/vercel.json`.
