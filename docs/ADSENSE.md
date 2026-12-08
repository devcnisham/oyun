# Google ads (AdSense)

Off by default. The home, blog and news ad slots show OYUN promos.

## Turn on (only after AdSense shows the site as approved)

1. AdSense, Ads, By ad unit: create two display units (one for wide banners, one for cards) and copy their numeric IDs.
2. In Vercel (Production) set `NEXT_PUBLIC_ADSENSE_ENABLED=true`, `NEXT_PUBLIC_ADSENSE_SLOT_BANNER` and `NEXT_PUBLIC_ADSENSE_SLOT_CARD`.
3. Redeploy. These are read at build time.

A placement shows a Google ad only when the switch is on, its slot ID is set and the visitor chose "Accept all". Otherwise the OYUN promo stays.

## What the switch changes

- Content-Security-Policy allows Google ad hosts.
- `Cross-Origin-Embedder-Policy` becomes `unsafe-none` and `Cross-Origin-Opener-Policy` becomes `same-origin-allow-popups`.
- The cookie banner and privacy policy mention advertising.

## Check after turning on

Not tested against live ads. Open the home page, accept cookies, and look for Content-Security-Policy errors in the console: Google adds ad hosts over time and officially supports only a nonce with `strict-dynamic`. Run Lighthouse on `/`; ads can lower the score. Visitors from the EEA or UK need a Google-certified consent platform, which this banner is not.

To turn off, remove `NEXT_PUBLIC_ADSENSE_ENABLED` and redeploy.
