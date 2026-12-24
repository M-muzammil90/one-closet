# ZAVRENO Project Cleanup Report

**Date:** 2026-12-23
**Scope:** Full repository inspection across root (`d:\MUZAVE`), `frontend/`, and `Backend/` (excluding `node_modules/` and `dist/`).

## 1. Inspection Summary
- **Total files inspected:** ~194 tracked/untracked project files (8 root files, 102 frontend files, 84 backend files).
- **Git & `.env` protection:** Verified `Backend/.env` and `frontend/.env` are excluded by `.gitignore` (`Backend/.gitignore` & root `.gitignore`). No git reset, branch deletion, or auto-commit was performed.

## 2. Files Removed (Confirmed Unnecessary)

### Frontend
| Exact Path | Reason | Reference Check |
|---|---|---|
| `frontend/bun.lock` | Abandoned Bun lockfile; project uses npm + `package-lock.json` | Not used by `package.json` or Vercel |
| `frontend/src/services/api.contracts.ts` | Obsolete frontend-only prototype contracts file | 0 imports across `frontend/` |
| `frontend/public/favicon.svg` | Legacy SVG favicon replaced by `/assets/brand/zavreno-favicon.png` | 0 references in `index.html` or `src/` |
| `frontend/public/assets/zavreno-wordmarrk.jpg` | Typo duplicate of legacy wordmark | 0 references across repo |
| `frontend/public/assets/zavreno-wordmark.jpg` | Legacy wordmark replaced by `/assets/brand/zavreno-logo-*.png` | 0 references across repo |
| `frontend/public/assets/zavreno-logo-white.png` | Legacy duplicate outside `public/assets/brand/` | `BrandLogo.tsx` & `OrderConfirmationPage.tsx` use `/assets/brand/zavreno-logo-white.png` |
| `frontend/public/assets/aistudio/` (8 PNGs: `image_1fbdefe2.png`, `image_4f77102c.png`, `image_536ce7ee.png`, `image_b8733a8c.png`, `image_befc8235.png`, `image_d49c0811.png`, `image__1__b8733a8c.png`, `image__2__536ce7ee.png`) | Unreferenced prototype/AI Studio images (`INITIAL_MEDIA_LIBRARY` is empty) | 0 references across `frontend/` and `Backend/` |
| `frontend/.env.example.gemini.bak` | Temporary `.bak` file (removed in prior pass) | 0 references |

### Backend
| Exact Path | Reason | Reference Check |
|---|---|---|
| `Backend/src/models/RateLimitBucket.ts` | Unused Mongoose model (`app.ts` uses `express-rate-limit`) | 0 imports across `Backend/` |
| `Backend/_dbg.mjs` | One-off debug script (removed in prior pass) | 0 references |

- **Total deleted in this cleanup:** **15 files** (+ 2 files in prior pass = **17 total**).
- **Dependencies removed:** **0** (`package.json` and `package-lock.json` intentionally preserved untouched).

## 3. Intentionally Retained Files
- `frontend/public/assets/zavreno-mark.png`: Referenced by `DEFAULT_BRAND_MARK` in `frontend/src/components/common/BrandLogo.tsx`.
- `frontend/public/assets/brand/*` (7 brand PNGs) and `frontend/src/assets/images/*` (6 studio editorial JPGs): Actively imported/used by `BrandLogo.tsx`, `index.html`, `Seo.tsx`, and `data/assets.ts`.
- `Backend/assets/zavreno-email-logo.jpg`: Used for email templates.
- `Backend/src/scripts/{checkDb,seedAdmin,migrate,verifyStaging}.ts`: Operational, migration, and staging verification scripts.
- All configs (`package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `vercel.json`, `.gitignore`), models, routes, controllers, services, validators, tests, and documentation.

## 4. Files Requiring Manual Approval (Left Untouched)
- `frontend/public/robots.txt` & `frontend/public/sitemap.xml`: Static fallback files alongside dynamic backend SEO routes (`Backend/src/routes/seo.routes.ts`); kept in case frontend hosting serves them directly.
- `frontend/src/assets/images/muzave_*.jpg`: Filenames still carry `muzave_` prefix even though imported via `STUDIO_ASSETS`; renaming requires updating `assets.ts` imports and verifying any external caches.
- `frontend/metadata.json`: AI Studio app metadata file; safe to keep or remove manually if unused by hosting.

## 5. Post-Cleanup Validation Results
- **Frontend `npm run lint` (`tsc --noEmit`):** **PASS** (exit `0`)
- **Frontend `npm run build` (`vite build`):** **PASS** (2507 modules transformed, built in `5.36s`)
- **Backend `npm run build` (`tsc -p tsconfig.json`):** **PASS** (exit `0`)
- **Backend `npm audit --omit=dev`:** **PASS — 0 vulnerabilities**
- **Backend `npx vitest run` (`NODE_ENV=test`, `MONGODB_URI_TEST=mongodb://127.0.0.1:27017/zevrano_test`):** **PASS — 4/4 files, 35/35 tests** (`variant-resolution` 6/6, `pricing` 10/10, `integration` 6/6, `gap-closure` 13/13)
