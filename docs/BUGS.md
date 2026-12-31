# Defect log

Every defect found while building goes here, including ones introduced and fixed in the same session. Newest first. Format: what happened, how it was found, the fix, what now prevents it.

## 2026-12-03

- **Logging out did not end the session on the server.** Logout only deleted the cookie, and the revocation list was in one instance's memory with no caller, so a copied cookie kept working for up to 8 hours. Found by a code review. Fixed: logout records a hash of the token in the shared `rate_limits` table and every instance checks it (needs setup step 8; if the database cannot be reached the check falls back to per-instance memory). Prevention: `src/modules/shared/backend/session-revocation.test.ts`.
- **Two server instances could both request a race-lost refund.** The only guard was in memory. Fixed: the refund is claimed in Postgres first, and released if the gateway rejects it. Prevention: `src/modules/web/backend/payments-hardening.test.ts`.
- **The published test webhook secret applied to any non-production `NODE_ENV`.** Fixed: only `development` and `test`. Prevention: same test.
- **Automatic refunds were never recorded in the database.** The insert targeted a table that does not match `oyun.refunds` and its error was ignored. Fixed: `public.record_refund` (setup step 24). Prevention: `supabase/tests/record_refund_test.sql`.
- **The webhook sent paise to `confirm_payment`, which compares rupees.** Every real payment would have failed with `amount_mismatch`. Fixed before online payments went live. Prevention: `payments-hardening.test.ts`.
- **A server without gateway keys reported refunds as processed.** Fixed: in production they stay `queued`. Prevention: same test.
- **Temporary passwords stayed valid indefinitely, and admin changes left no trace.** Fixed: forced change on first sign-in and an admin audit log, see `docs/adr/audit-log-and-forced-password-change.md`.
- **Next.js 16.4.2 had published security advisories.** Upgraded to 16.5.0.
## 2026-12-08

- **Two old addresses returned 404 and sport FAQs showed the old name.** Search Console reported `/turfs/mangalore` and `/curated` as not found, and sport page FAQs still said "Slot Arena" and listed Kadri, which has no public venue. Fixed: both addresses redirect to `/arenas`, FAQs say OYUN and drop Kadri. Prevention: `src/test/cross-cutting/search-redirects.test.ts`.
- **`/turfs/kadri` also returned 404.** Search Console still listed it after the two fixes above, since Kadri has no public venue. Fixed: it redirects to `/arenas` too. Prevention: same test.

## 2026-12-31

Partner portal audit. Tests: `courts.test.ts`, `day-plan.test.ts`, `courts-actions.test.ts`, `e2e/partner-courts.spec.ts`.

- **Google sign-in for partners was blocked by our own security policy.** The callback page was prebuilt, so none of its 33 scripts carried the request nonce. CI's prerender guard caught it, but the release went out anyway. It now renders per request.
- **Courts did nothing.** "Add court" saved a name, while booking, blocking and the calendar still treated the venue as one place, and the database allowed one booking an hour. The desk now books and blocks court by court. Needs `20261231000000_courts.sql`.
- **The desk could not book half of a split pitch.** Walk-ins always took the whole pitch, and whole-pitch bookings were missing from the calendar's day view.
- **Payouts said "Paid" with no payment.** The status was guessed from the date. It now needs a payout record; otherwise the week says awaiting, scheduled or nothing due.
- **A no-show who paid nothing was shown as Paid**, and a no-show who had paid at the desk lost that money from revenue.
- **The second hour of a two-hour booking looked free**, and could be blocked over.
- **Venues open past midnight:** 1 AM sorted before 6 AM, tonight's 1 AM booking could be marked a no-show in the evening, bulk block refused to cross midnight, and at midnight the desk lost the evening it was still working.
- **A forgotten check-in could only be recorded as a no-show.** "Played" now settles it, with the balance, for seven days.
- **Invoices kept asking for a balance the desk had already taken**, and cancelled ones did not say so.
- **Cancelling a paid walk-in did not mention the cash to give back.**
- **Links from Slots opened an empty list** when the booking was not today; "+ Add booking" there went nowhere useful.
- **QR check-in did not work on iPhones.** They now load a small reader (`jsqr`) when the camera opens.
- **Switching venue announced every booking of the new venue as new**, and the browser tab kept the title of the first page opened.
- **"Continue" on the Pricing step sent the venue application by itself.** Both buttons were one element to React, so the click carried over to Submit. Test: `e2e/partner-apply.spec.ts`.
- **A phone with a fast clock got a fake success** and its application was thrown away. Time on the page is now measured by the phone alone, and too fast is an error, not a pretend success.
- **Approved venues got a 25% last-minute discount the owner never agreed to**, and the evening rate stopped at 10 PM. Approval now keeps the quoted rates until closing, and the form shows what a weekend evening will cost.
- **The Partner page promised things that are not so:** payouts from OYUN, weekday-only deals, one-tap walk-ins. Corrected, with answers on commission, courts, alerts, cancellations and rain.
- **Layout:** on laptops the Home numbers covered the Walk-in and Block buttons, and the calendar's times printed over names; on phones Add-ons and Analytics were wider than the screen.

## 2026-12-11 and 2026-12-12

Found while checking the partner dashboard and Partner page redesign before release.

- **Spinning numbers had an `aria-label` on a `<strong>`.** Axe reports `aria-prohibited-attr` on the partner dashboard, check-in and calendar pages (serious). The plain figure is now visually hidden text and the spinning digits are `aria-hidden`. Prevention: `e2e/a11y.spec.ts` already scans these pages.
- **Two buttons called "Become a partner" on phones.** The sticky phone button and the header button shared a name, so `getByRole` matched both and four e2e tests failed. The sticky one now reads "Join as a partner".
- **Sports list on the Partner page scrolled sideways but could not be reached by keyboard.** Axe `scrollable-region-focusable` (serious, phones). It now has `tabIndex={0}` and a label.
- **Partner table headings were 4.26:1 contrast.** `#7b706b` on `#f4f1ed` misses 4.5:1 (axe `color-contrast`, check-in page on phones). Headings are now `#625955`.
- **Dashboard "Peak Day" showed ₹1 with no sales.** The chart scale was floored at 1 and also printed. It now prints the real peak.
- **Online part payments could be counted as money OYUN collected.** Marking the balance paid at the desk must not raise `amountPaid`, which feeds `onlineCollected` and payouts. The desk balance is stored in `cashCollected`, and `balanceDue()` reads both. Walk-ins and pay-at-venue bookings (`paymentMode: 'venue'`) do raise `amountPaid`, since OYUN never collected them. Prevention: `src/modules/shared/lib/balance-due.test.ts`.
- **Check-in desk still asked for money the desk had already taken.** The "due at venue" column and the cash tick box used `pricing.total - amountPaid`, which ignores the balance recorded by Mark paid. Both now use `balanceDue()`. Prevention: `src/modules/shared/lib/balance-due.test.ts`, `e2e/partner-money.spec.ts`.
- **Revenue left out money the desk had taken but not yet checked in.** `bookingRevenue()` counted a confirmed booking at `amountPaid` only. It now adds the desk balance (`deskBalance()`), and `onlineCollected()` is unchanged so payouts stay correct. Prevention: `src/modules/shared/lib/day-tally.test.ts`.
- **Release branch failed `tsc` on stale generated types.** A reused worktree still held `.next/types` from before the `@modal` slot existed. Prevention: delete `.next` before the release build.

## 2026-10-22

- **Service worker served the home page for any failed request.** The offline fallback returned the cached `/` HTML for every failed GET, so an offline `/api/*` call got HTML instead of an error, and cross-origin requests (Clerk, analytics) were intercepted too. Found in a mobile-web audit reading `public/sw.js`. Fixed: only same-origin requests are handled and only page navigations fall back to `/`; other failures return a network error. Prevention: `src/test/cross-cutting/service-worker.test.ts` runs the worker in a stubbed context.
- **Checkout, list-turf, matches and tournaments forms made iOS Safari zoom on focus.** Inputs were 13 to 15px; Safari zooms the page when a field under 16px is focused and does not zoom back. Found by a mobile forms audit. Fixed: inputs are 16px and 44px tall. Prevention: `src/test/cross-cutting/mobile-forms.test.ts`.
- **Checkout phone field was not a tel field and had no name.** It used `autoComplete="tel"` (expects +91 prefix) for a 10-digit number, was not `type="tel"`, and the name, phone and promo fields had only placeholders, so screen readers had no label. Found by the audit. Fixed: `type="tel"`, `autoComplete="tel-national"`, aria-labels, promo code `autoCapitalize="characters"` and `autoComplete="off"`. Prevention: same test.
- **Matches host form labels were not tied to their fields.** Eight `<label>`s had no `htmlFor`, so tapping a label did nothing and screen readers read the fields unnamed. Fixed with ids. Prevention: same test.
- **Matches and tournament join/register forms had no name or phone hints and buttons under 44px.** Phone fields lacked `inputMode="numeric"` and `autoComplete`, name fields lacked `autoComplete`, buttons were about 34px tall. Fixed: hints added, `minHeight: 44` on every button. Prevention: same test.
- **List-turf WhatsApp field showed a full keyboard.** Missing `inputMode="numeric"` and `autoComplete`. Fixed. Prevention: same test.

## 2026-10-17

- **Cached pages blocked their own scripts.** `/arenas`, turf, sport and area pages were cached by the CDN but still sent the per-request nonce policy, so the browser blocked Next's inline scripts and the turf page never loaded its slots. No build, test or CI check failed. Found by loading the live page and reading the console. Fixed in #357 (cached routes get the build-time policy). Prevention: the post-deploy check now confirms the cache headers; a test that asserts the policy per route is still missing.
- **Phone home page hydration error (React #418).** The phone home page is built at `/m` but shown at `/`, so the top bar and bottom nav rendered differently on server and client. Found by Lighthouse's console check, reproduced with a Clerk-key build at phone size. Fixed in #356 (treat `/m` as home).
- **Phone home page lost 20 SEO points.** `/m` was marked noindex. Found by the Lighthouse check. Fixed in #356.

## 2026-10-16

- **Every page rendered per request.** The root layout read the request nonce through `headers()` (added in #355 to fix the Clerk script block), which made all pages dynamic and uncacheable. Found by building with a Clerk key and reading the route table. Fixed in #356 (no read in the layout; `strict-dynamic` dropped so Clerk's loader is allowed by host).
- **Clerk scripts blocked by the security policy.** `strict-dynamic` ignored the host list, so Clerk's loader had no nonce. Found by reading the live console. Fixed in #355, then reworked in #356.
- **Top bar search overlapped the wordmark on narrow desktops.** A 460px minimum width beat the maximum. Found in code review. Fixed in #354.
- **Hidden top bar stayed focusable.** `opacity: 0` does not remove it from the tab order. Found in code review. Fixed in #354, then the hide behaviour was removed in #359.
- **Activity logging could break the action it recorded.** The logger read `ctx.partner.id` and threw when a context had no partner. Found when the check-in tests failed. Fixed in #354 by fixing the test context and keeping the logger strict.
- **Activity log cap was shared across all venues.** One busy venue could erase others' history. Found in code review. Fixed in #354 (cap per partner).
