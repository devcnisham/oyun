# Demo site (investors and venue owners)

A separate deployment that runs the real booking flow with **test** payments, so people can book a slot, pay with Cashfree's test mode and see the booking arrive in the partner dashboard. The live site (`www.oyun.co.in`) is never touched.

## What it does

- Shows a "Demo site. Payments are in test mode" banner on every page.
- Tells search engines to stay away (`robots.txt` disallows everything, pages are `noindex`).
- Checkout opens Cashfree's test window. After the player pays, the server asks Cashfree whether the order is paid for the exact server-calculated amount, for this browser, and only then creates the booking.
- "Pay at venue" still works as a plain reservation.
- The real OYUN hosts (`oyun.co.in`, `www.`, `book.`, `app.`, `help.`, `partner.`, `admin.`) refuse demo mode even if `DEMO_MODE` is set there by mistake.

## What it needs

1. **A separate database.** Use the `oyun-staging` Supabase project (it is paused, restore it in the Supabase dashboard) and apply every file in `supabase/migrations/` to it. Never point the demo at the production project: demo bookings would appear as real ones.
2. **Environment variables** on the demo deployment:
   - `DEMO_MODE=true`
   - `CASHFREE_SANDBOX_APP_ID`, `CASHFREE_SANDBOX_SECRET` (Cashfree **test** keys)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` of the staging project
   - `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (new values, not the production ones)
   - `LISTED_TURF_IDS=*` if the deployment is built as production, so venues are open for booking
   - Leave `RESEND_API_KEY`, `WHATSAPP_API_KEY`, `ERROR_WEBHOOK_URL` and the production Clerk keys unset (use Clerk development keys if sign-in is needed).
3. **An address** that is not one of the real hosts, for example `demo.oyun.co.in` (a DNS record at GoDaddy and a domain on the Vercel project) or a Vercel address. A Vercel preview is behind Vercel sign-in unless protection is turned off or a bypass link is shared.

## Known limits

- A paid Cashfree test order is not marked as used, so one test payment could be reused to book more slots. No real money is involved, so this is accepted on the demo.
- The Cashfree test window (`redirectTarget: _modal`) has not been run against Cashfree's servers from this code yet; try it once with test keys before showing anyone.
- Test card and UPI details are in Cashfree's documentation ("test data"); check there for the current values.

## Tests

`src/modules/shared/backend/demo.test.ts`, `src/test/cross-cutting/demo-site.test.tsx`, the demo cases in `src/modules/web/backend/cashfree-sandbox.test.ts` and `src/modules/shared/backend/csp.test.ts`, and the two demo actions in `src/test/cross-cutting/authorization-audit.test.ts`.
