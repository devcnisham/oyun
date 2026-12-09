import { roleForHost } from '@/modules/shared/backend/hosts';

type Env = Record<string, string | undefined>;

// A demo deployment (for investors and venue owners) runs the whole booking flow against a separate staging
// database with Cashfree test payments. It is switched on per deployment with DEMO_MODE=true.
export const demoMode = (env: Env = process.env) => env.DEMO_MODE === 'true';

export const demoPaymentsEnabled = (env: Env = process.env) =>
  demoMode(env) && Boolean(env.CASHFREE_SANDBOX_APP_ID && env.CASHFREE_SANDBOX_SECRET);

// The real OYUN hosts must never run the demo, even if DEMO_MODE is set there by mistake.
// Other hosts (a demo subdomain, a *.vercel.app address, localhost) are allowed.
export function demoHostAllowed(hostHeader: string | null | undefined) {
  if (!hostHeader) return false;
  const role = roleForHost(hostHeader);
  return role === null || role === 'preview';
}

// Root metadata: the demo must never be indexed (it repeats the public pages on another address).
export const pageRobots = (env: Env = process.env) =>
  demoMode(env)
    ? { index: false, follow: false }
    : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' as const, 'max-snippet': -1 } };
