// Google AdSense switch. Everything is off unless NEXT_PUBLIC_ADSENSE_ENABLED is "true" at build time.
// See docs/ADSENSE.md. Env names are written out in full so Next.js can inline them in the browser bundle.

/** Public publisher ID; also in public/ads.txt and the site's meta tag. */
export const ADSENSE_CLIENT = 'ca-pub-7098118424306918';

export function adsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ADSENSE_ENABLED === 'true';
}

/** Ad unit ID for a placement shape, or null to keep showing the OYUN promo. */
export function adSlot(format: 'banner' | 'card'): string | null {
  if (!adsEnabled()) return null;
  const id = format === 'banner' ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER : process.env.NEXT_PUBLIC_ADSENSE_SLOT_CARD;
  return id && /^\d+$/.test(id) ? id : null;
}
