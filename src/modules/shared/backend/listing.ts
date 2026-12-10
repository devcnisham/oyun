import { demoMode } from './demo';
import { LAUNCH_AT } from './hosts';

// Venue partners are not officially listed yet, so on the live site nobody can book until a venue is named here.
// Laptops and preview deployments are never affected, so development and tests keep working.
export const COMING_SOON_MESSAGE = 'This venue is not yet listed on OYUN. Online booking is coming soon.';

type Env = Record<string, string | undefined>;

/**
 * Whether players can hold slots and book at a venue.
 * Live site (VERCEL_ENV=production): after launch and only at venues in LISTED_TURF_IDS (comma-separated ids, or * for every venue).
 */
export function bookingsOpen(turfId: string, env: Env = process.env, now = Date.now()): boolean {
  if (env.VERCEL_ENV !== 'production') return true;
  if (now < LAUNCH_AT && !demoMode(env)) return false;
  const listed = (env.LISTED_TURF_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  return listed.includes('*') || listed.includes(turfId);
}
