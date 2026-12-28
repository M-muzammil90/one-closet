# ZEVRANO (Frontend + Backend)

Full-stack contemporary clothing e-commerce platform built with React, Vite, TypeScript, Tailwind CSS, Zustand, Express 5, MongoDB Atlas (Mongoose), Cloudinary, and Nodemailer.

- Hostinger deployment: see [HOSTINGER_DEPLOYMENT.md](HOSTINGER_DEPLOYMENT.md) for the single-domain full-stack setup and production environment variables.

- `frontend/` — Storefront and Admin Dashboard (`Vite` + `React` + `TypeScript`, deployable to Vercel as `one-closet`)
- `Backend/` — Express 5 REST API (`/api/v1`) and serverless Vercel handler (`Backend/api/index.mjs`, deployable to Vercel as `backend`)

## Local Development (Windows PowerShell)

### Backend
```powershell
cd D:\MUZAVE\Backend
npm install
# configure Backend\.env from Backend\.env.example
npm run check:db
npm run seed:admin
npm run dev
```

### Frontend
```powershell
cd D:\MUZAVE\frontend
npm install
# optional: frontend\.env (defaults in dev to http://localhost:5000/api/v1)
npm run dev
```

### Verification Commands
```powershell
# Backend TypeScript build + MongoDB Atlas integration suite
cd D:\MUZAVE\Backend; npm run build; npm test

# Frontend TypeScript check + production build
cd D:\MUZAVE\frontend; npm run lint; npm run build
```

## Vercel Production Deployment

### 1. Backend Vercel Project (`backend`)
- **Root Directory:** `Backend`
- **Framework Preset:** `Other`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `MONGODB_URI=mongodb+srv://...` (Atlas URI; database name is independent of the public brand)
  - `FRONTEND_URL=https://www.zavrenowears.com,https://zavrenowears.com` (add the exact frontend Vercel production origin if that alias is used; comma-separate exact HTTPS origins)
  - `TRUST_PROXY_HOPS=1`
  - `JWT_ACCESS_SECRET=<random-32+-chars>`
  - `JWT_REFRESH_SECRET=<random-32+-chars>`
  - `COOKIE_SECRET=<random-16+-chars>`
  - `CLOUDINARY_CLOUD_NAME=<cloud-name>`
  - `CLOUDINARY_API_KEY=<api-key>`
  - `CLOUDINARY_API_SECRET=<api-secret>`
  - `EMAIL_PROVIDER=smtp`
  - `SMTP_HOST=smtp.resend.com`
  - `SMTP_PORT=465`
  - `SMTP_SECURE=true`
  - `SMTP_USER=resend`
  - `SMTP_PASS=<resend-smtp-password>`
  - `EMAIL_FROM_NAME=ZAVRÉNO Support`
  - `EMAIL_FROM_ADDRESS=support@zavrenowears.com`
  - `EMAIL_REPLY_TO=zavrenosupport@gmail.com`
  - `SUPPORT_EMAIL=zavrenosupport@gmail.com`
  - `APP_BASE_URL=https://www.zavrenowears.com`
  - `OTP_HASH_SECRET=<random-32+-chars>`
  - `CRON_SECRET=<random-32+-chars>`
- **Documentation**: See [Backend/EMAIL_SETUP.md](Backend/EMAIL_SETUP.md), [Backend/SECURITY.md](Backend/SECURITY.md), and [Backend/AUDIT_REPORT.md](Backend/AUDIT_REPORT.md).
- **Optional (local/admin seed only, not required on Vercel):** `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `ADMIN_BOOTSTRAP_NAME`

### 2. Frontend Vercel Project (`one-closet`)
- **Root Directory:** `frontend` (required — do not leave this blank)
- **Framework Preset:** `Vite` or `Other`
- **Install Command:** `npm install`
- **Build Command:** `npm run build` (do **not** use `vite build`; that fails with `vite: command not found`)
- **Output Directory:** `dist`
- If Root Directory cannot be set, the repo-root `vercel.json` installs and builds `frontend/` automatically. Keep the **backend** project Root Directory as `Backend` so it does not use that file.
- **Environment Variables (must be set before the production build; Vite inlines them):**
  - Leave `VITE_API_URL` unset for Vercel. Both Vercel configs proxy `/api` to the backend so browser auth cookies stay first-party.
  - `VITE_SITE_URL=https://www.zavrenowears.com` (canonical origin for OG, canonical links, sitemap, and robots.txt)

Redeploy the frontend after changing `VITE_*` variables. After deploy, confirm both Production deployments are **Ready**, then test the storefront origin against `/api/v1/health` with no CORS errors. `FRONTEND_URL` on the backend must match the exact frontend origin(s).

## Security Rules
- Never commit `.env`, `frontend/.env`, or `Backend/.env`.
- Admin accounts cannot be registered via public signup; create the initial admin with `npm run seed:admin`.
- Checkout requires server-side price/stock validation and verified 6-digit email OTP before Cash on Delivery order placement inside MongoDB transactions.
