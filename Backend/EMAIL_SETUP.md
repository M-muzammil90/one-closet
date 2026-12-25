# ZAVRÉNO transactional email setup

## Current architecture and recommended provider

The backend is a Node.js/Express TypeScript application deployed as a Vercel Function. `Backend/vercel.json` points at `Backend/api/index.mjs`, which imports the compiled Express app. MongoDB Atlas stores checkout intents and the email outbox. The frontend has its own Vercel deployment. Secrets belong in the **backend Vercel project** only.

The code keeps a single email transport interface. `EMAIL_PROVIDER=resend` sends through Resend's HTTPS email API, including a stable idempotency key for queued order events. `EMAIL_PROVIDER=smtp` remains available for temporary Gmail SMTP or another SMTP relay. Set `EMAIL_FROM_NAME=ZAVRENO` for the visible sender label; it is also applied to legacy `EMAIL_FROM="Old Name <address>"` values. No provider account, domain or sender is verified by this repository.

| Provider | Fit for this application | Trade-off |
| --- | --- | --- |
| Resend | Recommended for the current Vercel/TypeScript backend. Direct API, sending-only keys, webhooks and idempotent email requests. Existing email functions need no provider-specific business logic. | Requires a provider account and a verified sending domain for the intended custom sender. Published pricing currently lists a free tier of 3,000 messages/month with a 100/day limit, and Pro at $20/month for 50,000; check current terms before choosing. |
| Postmark | Strong transactional-only option with message streams and delivery activity. | Separate provider integration and account pricing; no need to introduce it alongside Resend for this application. |
| Brevo | Useful when transactional messages and marketing/customer messaging need one platform. | Broader platform than the current transactional-only need; its free plan is currently listed as 300 emails/day. |
| Amazon SES | Low unit cost and API/SMTP options. | Adds AWS account, region, sandbox/production access and more operational setup. Current AWS pricing is plan/region dependent; check the SES pricing page. |
| Gmail SMTP | Acceptable for local development or a short transition if using a Google App Password and a sender owned by that account. | Consumer Gmail is not a dependable production transactional service and cannot authenticate a domain you do not control. It is a likely contributor to inconsistent spam placement. |

Resend's current published plan and SMTP/API information: [pricing](https://resend.com/pricing), [email API](https://resend.com/features/email-api), [SMTP details](https://resend.com/changelog/smtp-service), and [idempotency keys](https://resend.com/changelog/idempotency-keys). Postmark: [pricing](https://postmarkapp.com/pricing/). Brevo: [pricing plans](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans). AWS SES: [pricing](https://aws.amazon.com/ses/pricing/).

## Configuration

Use backend-only variables. Do not prefix these with `VITE_`.

```dotenv
EMAIL_PROVIDER=resend
EMAIL_API_KEY=<sending-only Resend key>
EMAIL_FROM_NAME=ZAVRENO
EMAIL_FROM_ADDRESS=<verified address from your owned domain>
EMAIL_REPLY_TO=<monitored support address>
SUPPORT_EMAIL=<monitored support address>
APP_BASE_URL=https://<your actual public website>
ORDER_NOTIFICATION_EMAIL=<admin inbox for new orders>
OTP_HASH_SECRET=<independent random secret, at least 32 characters>
CRON_SECRET=<independent random secret, at least 32 characters>
```

The repository schema retains SMTP settings for a deliberate temporary SMTP mode:

```dotenv
EMAIL_PROVIDER=smtp
SMTP_HOST=<provider host>
SMTP_PORT=465
SMTP_USER=<provider username>
SMTP_PASS=<provider password or app password>
```

When using Gmail SMTP, use a Google App Password where Google account settings require it, not the normal account password. The application enforces TLS 1.2 and uses implicit TLS on port 465; for other SMTP ports it requires STARTTLS. Do not configure both SMTP and Resend as fallbacks. Production startup rejects incomplete mail, app URL, OTP pepper or cron secret configuration.

## Domain and DNS checklist

`zavreno.com` has not been purchased or verified in this work. No availability claim is made. Choose a domain only after the brand name and registrar decision are final. A flexible structure is a dedicated sending subdomain such as `mail.<owned-domain>` and addresses such as `orders@mail.<owned-domain>` and `support@<owned-domain>`. Keep the sender display name separate so it can change without code changes.

After purchase:

1. Add the chosen sending domain/subdomain in the Resend dashboard and create a sending-only API key restricted to it.
2. Copy the **exact** TXT, MX or CNAME records Resend displays. The required records and values are generated for the domain/account; do not copy example values from this guide.
3. At the registrar/DNS host, add each record with the record type, host/name and value exactly as shown. If the host appends the zone name automatically, enter only the host part requested by that DNS UI.
4. Check existing SPF first. A domain must have one effective SPF TXT record. Merge the provider's authorization into the existing SPF policy instead of publishing a second SPF record.
5. Publish the provider's DKIM record(s) exactly as generated. Wait for DNS propagation, then use Resend's verify action and inspect the domain authentication status.
6. Add a DMARC record for the sending domain. Start with monitoring (`p=none`) and a reporting mailbox you control. Review reports and confirm SPF/DKIM alignment for every legitimate sender before moving to `p=quarantine`, then `p=reject`. Do not enforce a strict policy while another service still sends from the domain without authentication.
7. Confirm the provider's Return-Path/bounce domain and that its SPF/DKIM identifiers align with the visible From domain under DMARC. Configure Reply-To to a mailbox you actually monitor.
8. Send test messages to Gmail, Outlook and Apple Mail accounts you control. Inspect message headers for SPF, DKIM and DMARC `PASS`, check provider events for accepted/delivered/bounced/complained, and use Google Postmaster Tools after there is enough domain volume.
9. Start with low volume. Remove invalid addresses and suppress hard bounces and complaints. Do not repeatedly resend OTPs to a bounced address.

DNS changes can take time to propagate. Use the provider's domain verification page as the authority for its generated records; `dig TXT <host>` or `nslookup -type=TXT <host>` can confirm what public DNS currently returns. Inbox placement is ultimately decided by recipient providers and cannot be guaranteed.

## Checkout, OTP and order email behavior

Checkout intents remain valid for 30 minutes. The frontend now keeps only the checkout intent ID/token, email, pricing and expiry in per-tab `sessionStorage` so refresh does not discard a live verification step. It never stores an OTP. Expired or closed sessions return a customer-facing restart instruction.

Registration and checkout OTPs are generated with a cryptographic random source, stored as purpose- and email-bound HMACs using `OTP_HASH_SECRET`, expire after 10 and 5 minutes respectively, and are limited to five failed verifications. Password reset uses a separate purpose and a random single-use reset token. A MongoDB-backed rate-limit collection enforces per-email and per-IP windows across Vercel instances. Registration, checkout and reset flows have 60-second resend cooldowns; send limits are five per email/hour by default. OTP documents expire by `expiresAt`; operational rate-limit documents expire 24 hours after creation on a separate TTL index. Rate checks enforce `windowExpiresAt` directly because TTL cleanup is asynchronous.

`OTP_HASH_SECRET` and `CRON_SECRET` must be distinct random values. Rotating `OTP_HASH_SECRET` invalidates all outstanding OTP hashes (and hashed rate-limit keys); deploy the new value consistently to every backend instance and ask customers with in-flight codes to request a fresh code. Do not log or commit either secret. The rate-limit index is separate from the existing `windowExpiresAt` index so deployments with an older non-TTL index do not need to drop or modify it during startup.

Checkout OTP send uses an atomic short-lived send lock. It does not consume the previous valid challenge until the provider accepts the new message. If delivery fails, only the new challenge is removed and the send lock is released.

Order creation and notification are separate. A unique Mongo outbox event is written alongside order creation in the transaction; email provider failure therefore cannot roll back a valid order. After commit, the customer confirmation and configured admin notification are attempted immediately. Admin order-status and explicitly confirmed COD payment events are also attempted immediately. Outbox records contain the order reference, recipient, event kind, attempt state and non-sensitive delivery error code. The scheduler retries pending failures. Resends use stable event keys with the Resend API's idempotency header. Temporary failures use bounded backoff; permanent failure or six attempts moves an event to `failed`. `sent` means the provider accepted the request, not that the recipient inbox delivered it. If the provider accepts a message and the function fails before marking the row sent, a retry is possible. Resend idempotency suppresses duplicate API requests for its documented key window; SMTP cannot guarantee suppression after an ambiguous timeout. The Resend dashboard/webhooks remain the source for delivery, bounce and complaint events.

COD orders remain `pending` after delivery until an administrator explicitly confirms that cash was received. That action creates an idempotent payment confirmation email event. It does not represent an online payment gateway or refund integration.

The backend exposes `GET /api/v1/internal/email-outbox` for Vercel Cron and `POST` for other schedulers, both protected by `Authorization: Bearer $CRON_SECRET`. Vercel Cron sends GET and supplies that authorization header when the production `CRON_SECRET` variable is configured. Each invocation processes one item to stay within the configured 30-second function limit. Cron delivery is best effort; monitor invocations and keep manual replay available.

After confirming that the deployed plan supports the needed frequency, merge this exact shape into `Backend/vercel.json` (do not replace its existing functions or rewrites):

```json
{
  "crons": [
    {
      "path": "/api/v1/internal/email-outbox",
      "schedule": "* * * * *"
    }
  ]
}
```

The one-minute schedule requires a plan that supports per-minute jobs. Vercel's current guidance says Hobby is limited to daily execution, while Pro and Enterprise support per-minute schedules. Since the account plan is unknown, no cron entry has been added to the deployed configuration. On a daily-only plan, use an approved external scheduler or upgrade before relying on prompt retries.

## Manual Setup Required Before Production

- Purchase and control a domain if you want domain-based sender addresses; the possible `zavreno.com` name has not been checked or purchased.
- Create and verify a Resend account and sending domain; create a restricted sending key.
- Publish the provider-generated SPF/DKIM/Return-Path records and a monitored DMARC policy.
- Set the backend Vercel project's variables above. Keep `EMAIL_API_KEY`, `OTP_HASH_SECRET`, and `CRON_SECRET` in the backend production environment only. Set matching safe values in Preview only if Preview should send mail.
- Set `APP_BASE_URL` to the actual public storefront and set support/reply-to/admin recipients to mailboxes that exist.
- Configure a scheduler to POST the outbox endpoint. Confirm the account plan supports the needed interval; Vercel Cron/Schedules does not guarantee every invocation and the current Hobby cron limit is daily.
- Confirm MongoDB Atlas network access and production indexes. Existing OTP hashes created before deployment use the old keying scheme and will not verify after rollout; users with an in-flight code must request a new one.
- Verify DNS authentication and send test messages to controlled inboxes. Confirm order and status events in Resend's activity view; do not test against real customer recipients.
- Monitor bounces, complaints and provider delivery events. This code does not currently consume Resend webhook events into an application delivery ledger.

## Deployment sequence

1. Back up the current backend environment configuration securely; never commit it.
2. Configure the new secrets and sender values in the backend Vercel project. Do not change the frontend deployment variables for this mail setup.
3. Deploy the backend build. Validate health status, email config status, and the protected outbox route without sending to a customer.
4. Verify Resend domain status and send a controlled test message. Only then enable the chosen outbox schedule.
5. Place a controlled test order, inspect one customer confirmation and one admin notification, update its status, and confirm one status message. Verify outbox state and provider activity before production traffic.
6. Roll back the code if needed, but keep secrets out of Git and do not delete outbox/order data. If the old deployment needs SMTP temporarily, set `EMAIL_PROVIDER=smtp` and provide verified SMTP credentials/sender on the backend project.
