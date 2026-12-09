# Integrations

Every outside service OYUN uses or will need. Status is as of 2026-12-09. Secrets live in Vercel (project `oyun`) and are never committed.

## In use

| Service | Used for | Env vars | Status |
| --- | --- | --- | --- |
| Vercel | Hosting, deploys, Analytics, Speed Insights | none (deploys are manual, see `docs/DEPLOY-SCHEDULE.md`) | Live. The daily deploy needs the `VERCEL_DEPLOY_HOOK` GitHub secret, which is missing. |
| Supabase | Database, shared rate limits | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Live |
| Clerk | Player sign-in | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and its secret key | Live site still uses a development instance. Needs production keys before real launch. |
| Google Analytics 4 | Traffic, after cookie consent | `NEXT_PUBLIC_GA_ID` | Live |
| Google Search Console | Search performance, sitemap | `GOOGLE_SITE_VERIFICATION` | Live. Domain property under admin@oyun.co.in, sitemap read. |
| Google Workspace | admin@oyun.co.in mail, SPF/DKIM/DMARC | none | Live |
| GoDaddy | DNS for oyun.co.in | none | Live |
| Cashfree | Online payments | `CASHFREE_SANDBOX_*` (sandbox only) | Sandbox only. Needs KYC (business PAN and bank details, done by the owner) before live payments. |
| Cashfree (demo site) | Test payments on the demo site | `DEMO_MODE`, `CASHFREE_SANDBOX_APP_ID`, `CASHFREE_SANDBOX_SECRET` | Code ready. Needs the demo deployment set up (`docs/DEMO-SITE.md`). |
| Razorpay | Online payments (candidate to replace Cashfree) | `RAZORPAY_SANDBOX_*` (test keys, development only) | Test checkout only. The owner must complete Razorpay KYC and a settlement bank account before live payments. |
| Google AdSense | Ads | `NEXT_PUBLIC_ADSENSE_ENABLED`, `NEXT_PUBLIC_ADSENSE_SLOT_BANNER`, `NEXT_PUBLIC_ADSENSE_SLOT_CARD` | Waiting for Google to approve the site. See `docs/ADSENSE.md`. |

## Code is ready, service not connected

| Service | Used for | Env vars | Status |
| --- | --- | --- | --- |
| Resend | Booking emails | `RESEND_API_KEY` | Not set. Add the sending domain records in GoDaddy when the account exists. |
| WhatsApp or SMS provider | Booking confirmations | `WHATSAPP_API_KEY` | Not set; messages are simulated. |
| Alert webhook | Error alerts | `ERROR_WEBHOOK_URL` | Not set |
| PagerDuty or Opsgenie | Paging for incidents | `PAGERDUTY_ROUTING_KEY`, `OPSGENIE_API_KEY`, `PAGING_WEBHOOK_URL` | Not set |

## Later

| Service | Why | Notes |
| --- | --- | --- |
| Sentry | Error tracking (org `oyun-nk`, project `oyun-web`) | Wired in `monitoring.ts`: set `SENTRY_DSN`, every server and client error is sent (path only, no query). No SDK, no browser script. |
| PostHog | Product analytics, funnels (US cloud) | Wired in `ConsentAnalytics.tsx`: set `NEXT_PUBLIC_POSTHOG_KEY`. Loads only after "Accept all". CSP opens only when the key is set. |
| Google Business Profile | Local search for the brand | Needs a business address. |
| Uptime monitor | Alert when the site is down | Any HTTP check on `https://www.oyun.co.in`. |

## Rules for adding one

- Anything that tracks players loads only after "Accept all" on the cookie banner.
- Add its hosts to `src/modules/shared/backend/csp.ts`, and mention it on the privacy page.
- Keep it off by default behind an environment variable, as AdSense is.
- Add the row above in the same change.

## Launch interest list

The home page form ("Be first on the ground") saves a mobile number or email to the `interest_signups` table (migration `20261211000000_interest_signups.sql`, must be applied to Supabase before the form works in production). Read the list in Supabase; there is no admin screen yet. No messages are sent automatically.
