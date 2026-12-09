# Demo site (investors and venue owners)

A separate deployment that runs the real booking flow with **test** payments, so people can book a slot, pay with Cashfree's test mode and see the booking arrive in the partner dashboard. The live site (`www.oyun.co.in`) is never touched.

## What it does

- Shows a "Demo site. Payments are in test mode" banner on every page.
- Tells search engines to stay away (`robots.txt` disallows everything, pages are `noindex`).
- Checkout opens Cashfree's test window. After the player pays, the server asks Cashfree whether the order is paid for the exact server-calculated amount, for this browser, and only then creates the booking.
- "Pay at venue" still works as a plain reservation.
- The real OYUN hosts (`oyun.co.in`, `www.`, `book.`, `app.`, `help.`, `partner.`, `admin.`) refuse demo mode even if `DEMO_MODE` is set there by mistake.

## Setup (as done for demo.oyun.co.in)

1. **A separate database.** The `oyun-staging` project on the main Supabase account is paused and the free plan allows two active projects, so the demo uses its own project, `oyun-demo`, on a second free account (`admin@oyun.co.in`). Never point the demo at the production project: demo bookings would appear as real ones.
   - Apply all files in `supabase/migrations/`, in order, once. Easiest: join them into one file (`cat $(ls supabase/migrations/*.sql | sort) > demo-schema.sql`), paste it into the project's SQL editor and click Run, then check that the Table Editor shows 30 tables in the `oyun` schema.
   - From a terminal use `psql` with the **Session pooler** string from the Connect panel (host like `aws-1-ap-south-1.pooler.supabase.com`, user `postgres.<project ref>`). The direct host is IPv6 only and fails on most home networks. The pooler host differs per project, so copy it from the panel.
   - Venues need no seed: the app fills an empty database with the launch venues on the first request.
2. **A separate Vercel project**, `oyun-demo`, linked to the same repository. Create it with `POST /v11/projects` (`vercel api`); the MCP "create git project" call reuses the existing `oyun` project instead. `vercel.json` keeps auto-deploys off, so deploy by hand with `vercel api /v13/deployments` against the `oyun-demo` project (same body as production in `docs/STAGING.md`).
3. **Environment variables** on `oyun-demo` (Production):
   - `DEMO_MODE=true`
   - `NEXT_PUBLIC_SITE_URL=https://demo.oyun.co.in`
   - `LISTED_TURF_IDS=*` so every venue is open for booking
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` of the demo project
   - `CASHFREE_SANDBOX_APP_ID`, `CASHFREE_SANDBOX_SECRET` (Cashfree **test** keys)
   - `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PARTNER_EMAIL`, `PARTNER_PASSWORD` (new values, not the production ones). Without the partner pair nobody can sign in to the partner dashboard to see demo bookings.
   - Leave `RESEND_API_KEY`, `WHATSAPP_API_KEY`, `ERROR_WEBHOOK_URL` and the production Clerk keys unset (use Clerk development keys if sign-in is needed).
4. **An address** that is not one of the real hosts: add `demo.oyun.co.in` to the `oyun-demo` project, then a CNAME `demo` at GoDaddy pointing to the value `get_domain_config` shows for the project (it was `5a92586e09b65fc5.vercel-dns-017.com.`). Standard Vercel protection covers only `*.vercel.app` addresses, so the custom domain is public; share the link only with people who should try it.

## Known limits

- A paid Cashfree test order is not marked as used, so one test payment could be reused to book more slots. No real money is involved, so this is accepted on the demo.
- The Cashfree test window (`redirectTarget: _modal`) has not been run against Cashfree's servers from this code yet; try it once with test keys before showing anyone.
- Test card and UPI details are in Cashfree's documentation ("test data"); check there for the current values.

## Tests

`src/modules/shared/backend/demo.test.ts`, `src/test/cross-cutting/demo-site.test.tsx`, the demo cases in `src/modules/web/backend/cashfree-sandbox.test.ts` and `src/modules/shared/backend/csp.test.ts`, and the two demo actions in `src/test/cross-cutting/authorization-audit.test.ts`.
