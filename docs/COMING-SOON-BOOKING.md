# Venues not officially listed yet

Venue partners are not officially listed, so on the live site Book and Checkout show a "Not yet listed" popup and nobody can hold slots or book.

## How it works

- `bookingsOpen(turfId)` in `src/modules/shared/backend/listing.ts` decides.
- Only the live site is affected (`VERCEL_ENV=production`). Laptops, tests and preview deployments book as before.
- On the live site a venue is open only if its id is in the `LISTED_TURF_IDS` environment variable (comma-separated, or `*` for every venue). Unset means every venue is closed.
- The venue page passes `comingSoon` to `BookingFlow`, which shows `ComingSoonDialog` instead of holding slots.
- `holdSlots` and `createBookings` refuse on the server too, so the popup cannot be skipped.

## List a venue

In Vercel (project `oyun`, Production) set `LISTED_TURF_IDS` to the venue ids, then deploy. The variable is read on the server at request time, so a redeploy is enough.

## Not covered

Browsing, search and the venue page stay open. Existing bookings are unchanged. Not tested on the live site yet.
