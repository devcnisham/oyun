# Domains and subdomains

OYUN opens to players on **1 January 2027 at midnight IST**. Before then, public page requests on `oyun.co.in`, `www`, `app`, `book`, and `help` temporarily redirect to `https://www.oyun.co.in/countdown`. The exceptions on `www` are `/blog`, `/news`, `/about`, `/guides`, `/faq`, `/privacy` and `/terms`, which the countdown page links to. Those and the countdown are the only pages in the production sitemap during this period.

| Host | After launch |
|---|---|
| `oyun.co.in` | Redirects to `www` through Vercel |
| `www.oyun.co.in` | Public landing page, venue discovery, booking, and help |
| `app.oyun.co.in` | Permanent redirects to the corresponding paths on `www` |
| `book.oyun.co.in` | Permanent redirects to `www`. Its root goes to `/arenas` |
| `help.oyun.co.in` | Permanent redirects to `www`. Its root goes to `/help` |
| `partner.oyun.co.in` | Venue owner dashboard at `/partner`, available before launch |
| `admin.oyun.co.in` | Admin dashboard at `/admin`, available before launch |
| `demo.oyun.co.in` | Separate demo deployment, available before launch |

Host routing lives in `src/modules/shared/backend/hosts.ts` and `src/proxy.ts`. The production booking actions reject reservations before the launch time. After launch, the existing `LISTED_TURF_IDS` setting controls which live venues can accept online bookings. Demo deployments still use their own configuration and data. A team preview cookie can expose pages early, while the production booking rules still apply.

Local development continues to expose its normal routes. Open `http://localhost:3000/countdown` to preview the Coming Soon page.
