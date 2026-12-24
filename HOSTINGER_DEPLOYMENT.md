# Hostinger deployment

This repository can run as one Node.js web app: Express serves the API at `/api/v1` and the built Vite storefront on the same domain. Keeping both on the same origin also keeps browser cookie authentication first-party.

## Hostinger Web or Cloud hosting

Create a Node.js Web App and connect the repository root (the folder containing this file and the root `package.json`). Use these build settings:

| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Runtime | Node.js 22 (22.12+) or 24 |
| Package manager | npm |
| Build command | `npm run build` |
| Entry file / start command | `Backend/dist/server.js` or `npm start` |
| Output directory | Leave empty for the Node app |

The root build script installs both lockfile-based projects and builds the backend and frontend. The frontend is emitted to `frontend/dist`; the backend serves it when `SERVE_FRONTEND=true`. The long-running Node server also drains queued order emails every minute, so no separate Hostinger cron job is needed.

## Environment variables

Add these in the Hostinger Node.js app environment settings. Do not commit production values to either `.env` file.

```dotenv
NODE_ENV=production
SERVE_FRONTEND=true
FRONTEND_URL=https://your-domain.com
APP_BASE_URL=https://your-domain.com
VITE_SITE_URL=https://your-domain.com
TRUST_PROXY_HOPS=1
MONGODB_URI=<your-production-mongodb-atlas-uri>
JWT_ACCESS_SECRET=<unique-random-secret-at-least-32-characters>
JWT_REFRESH_SECRET=<different-unique-random-secret-at-least-32-characters>
COOKIE_SECRET=<unique-random-secret-at-least-16-characters>
OTP_HASH_SECRET=<unique-random-secret-at-least-32-characters>
CRON_SECRET=<different-unique-random-secret-at-least-32-characters>
EMAIL_PROVIDER=resend
EMAIL_FROM_NAME=ZAVRENO
EMAIL_FROM_ADDRESS=<verified-sender-address>
EMAIL_REPLY_TO=<reply-address>
SUPPORT_EMAIL=<support-address>
EMAIL_API_KEY=<resend-api-key>
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<cloudinary-api-key>
CLOUDINARY_API_SECRET=<cloudinary-api-secret>
```

If using SMTP, set `EMAIL_PROVIDER=smtp` and provide `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and a verified sender using `EMAIL_FROM_ADDRESS`. Remove `EMAIL_API_KEY` if Resend is not used. `EMAIL_REPLY_TO` and `SUPPORT_EMAIL` may be omitted if unused. Cloudinary credentials are needed for admin media uploads.

Set `FRONTEND_URL` and `APP_BASE_URL` to the exact HTTPS origin users open. If both the apex and `www` names are live, list both in `FRONTEND_URL` separated by a comma; `APP_BASE_URL` should remain the canonical domain. `VITE_SITE_URL` is read during the build, so redeploy after changing it. Leave `VITE_API_URL` unset; the storefront calls `/api/v1` on its own domain.

Generate the JWT, cookie, OTP, and cron secrets independently in a password manager. Never reuse secrets across fields.

## First admin account

Create the first admin once, from a trusted local terminal, against the production database. Temporarily set `MONGODB_URI`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, and `ADMIN_BOOTSTRAP_NAME` in the terminal environment, then run:

```powershell
npm run seed:admin --prefix Backend
```

Do not commit the values or leave the bootstrap password in the Hostinger app environment after the admin is created.

## Deploy and check

1. Enable SSL for the domain before adding the HTTPS environment values.
2. Deploy the repository from its root and check Hostinger build and runtime logs.
3. Open `https://your-domain.com/` and a client-side route such as `/shop` directly; both should load the storefront.
4. Open `https://your-domain.com/api/v1/health`; it should return `ok: true` and `database: connected`.
5. Sign in to the admin, upload an image, add an item to a cart, and place a test order using the configured email provider. The server will pick up queued order emails on its next outbox cycle.

The API health route is also the quickest check that Hostinger can reach MongoDB Atlas. Ensure the Atlas network access list permits the app's outbound connection before testing.

## VPS

The same root `package.json` works on a VPS. Use Node.js 22.12+ or 24, install dependencies/build with `npm run build`, set the environment variables above, then run `npm start` behind the VPS web server's HTTPS reverse proxy. Keep the proxy's forwarded protocol and host headers enabled so secure cookies and rate limiting see the public request origin.
