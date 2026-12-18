# MUZAVE (Frontend + Backend)

This repo contains:
- `frontend/` — existing React + Vite + TypeScript + Tailwind storefront/admin UI (unchanged visual design/routes)
- `Backend/` — Node.js + Express + TypeScript + MongoDB (Mongoose) API (`/api/v1`)

## What was implemented (code)
- Frontend moved into `frontend/` and wired to real API via Axios (`frontend/src/services/*`, `frontend/src/store/*`).
- Backend scaffolded in `Backend/` with MongoDB models, JWT auth (access/refresh cookies), bcrypt password hashing, RBAC admin middleware, Zod validation, rate limiting, Helmet/CORS, upload middleware, Cloudinary upload route, Nodemailer email service.
- Auth: register + email OTP verification, resend OTP, login, refresh, logout, `/me`, forgot/reset password.
- Checkout: server-side cart/price/stock validation, checkout intent, email OTP (hashed, expiry, attempts/resend limits), OTP verify auto-places COD order in a Mongo transaction, decrements stock, clears cart, marks intent completed, sends confirmation email.
- Storefront pages rewired for key flows: catalog fetch, cart API, wishlist API, auth pages (register/verify/login/forgot), checkout OTP flow, order tracking, account bootstrap/logout.
- Demo business data neutralized in `frontend/src/data/seed.ts` (empty catalogs/orders/customers; no demo login/order placement). Local image upload utility replaced with backend Cloudinary upload helper.
- Admin/CMS/product/category/coupon/review/contact/media routes added (initial). Admin store bootstrap fetches from API.

## Important manual setup (required before real testing)
1. **MongoDB Atlas**: create cluster + DB user + network access, then set `MONGODB_URI` in `Backend/.env`.
2. **SMTP (Nodemailer)**: set `SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/EMAIL_FROM` in `Backend/.env` (required for OTP + order emails).
3. **Cloudinary**: set `CLOUDINARY_CLOUD_NAME/CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET` for real image uploads.
4. **JWT/Cookie secrets**: set strong values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`.
5. Optional SMS envs exist but SMS is not implemented.

## Windows setup
### Backend
```powershell
cd D:\MUZAVE\Backend
npm install
# fill Backend/.env (see Backend/.env.example)
npm run check:db      # verifies MongoDB connection (requires MONGODB_URI)
npm run seed:admin    # creates first admin (requires ADMIN_BOOTSTRAP_* and DB)
npm run dev           # starts API on http://localhost:5000
```

### Frontend
```powershell
cd D:\MUZAVE\frontend
npm install
# optional: frontend/.env (VITE_API_URL defaults to http://localhost:5000/api/v1)
npm run dev           # starts Vite (configured for port 3000)
```

## Actual checks run in this session
- `Backend`: `npm install` completed; `npx tsc --noEmit` passed; `npm run build` passed.
- `Frontend`: `npm install axios` completed; `npx tsc --noEmit` passed.
- `npm run dev` / runtime API tests were **not** completed because real MongoDB/SMTP/Cloudinary credentials were not provided (`Backend/.env` is placeholders).

## Known gaps / next fixes (be honest)
- Some admin pages still contain legacy local-store assumptions and need full CRUD wiring against backend responses (products/categories/orders detail editing, dashboard metrics, homepage builder persistence shape).
- Product detail / wishlist / some CMS sections may need additional API mapping to match backend document shapes exactly.
- Checkout frontend sends item IDs; backend validates prices/stock from DB (server-trusted). Final hardening should prefer server cart as sole source and remove client item fallback.
- No automated tests were added/run; end-to-end email/Cloudinary/Mongo flows require real env credentials.
- `node_modules` and build artifacts should remain uncommitted; review `.gitignore` before committing.

## Security notes
- Do not commit `.env` files or secrets.
- Admin is not publicly registrable; use `npm run seed:admin` once.
- OTPs are hashed and expiring; checkout order placement revalidates stock/prices and runs in a transaction.
