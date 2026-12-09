import { adsEnabled } from './ads';
import { demoPaymentsEnabled } from './demo';
import { POSTHOG_ASSETS, POSTHOG_HOST, posthogKey } from './posthog';

// Clerk's Frontend API host is encoded in the publishable key (pk_test_/pk_live_ + base64("host$"))
export function clerkFrontendApi(): string {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!key) return '';
  try {
    const host = Buffer.from(key.split('_')[2] ?? '', 'base64').toString('utf8').replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : '';
  } catch {
    return '';
  }
}

/**
 * Builds Content-Security-Policy header.
 * When a nonce is provided:
 * - Drops 'unsafe-inline'
 * - Uses 'nonce-${nonce}' and for modern browsers
 */
export function buildCsp(nonce?: string, isDev = process.env.NODE_ENV !== 'production'): string {
  const clerk = clerkFrontendApi();
  const clerkScript = clerk ? ` ${clerk} https://challenges.cloudflare.com` : '';
  const clerkConnect = clerk ? ` ${clerk}` : '';
  const clerkFrame = clerk ? ` https://challenges.cloudflare.com` : '';

  const cashfree = (isDev && process.env.CASHFREE_SANDBOX_ENABLED === 'true') || demoPaymentsEnabled();
  const cashfreeFrames = cashfree ? ' https://sdk.cashfree.com https://sandbox.cashfree.com https://payments-test.cashfree.com' : '';
  const razorpay = isDev && process.env.RAZORPAY_SANDBOX_ENABLED === 'true';
  const razorpayHosts = razorpay ? ' https://checkout.razorpay.com https://api.razorpay.com' : '';
  const ads = adsEnabled();
  const adScripts = ads ? ' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.doubleclick.net https://*.adtrafficquality.google' : '';
  const adConnect = ads ? ' https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google' : '';
  const adFrames = ads ? ' https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://*.adtrafficquality.google' : '';
  const ph = posthogKey() ? true : false;
  const phScripts = ph ? ` ${POSTHOG_ASSETS}` : '';
  const phConnect = ph ? ` ${POSTHOG_HOST} ${POSTHOG_ASSETS}` : '';
  const scriptSrc = nonce
    ? `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ''} https://cdnjs.cloudflare.com https://www.googletagmanager.com https://va.vercel-scripts.com${clerkScript}${phScripts}`
    : `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://cdnjs.cloudflare.com https://www.googletagmanager.com https://va.vercel-scripts.com${clerkScript}${phScripts}`;

  return [
    "default-src 'self'",
    scriptSrc + (cashfree ? ' https://sdk.cashfree.com' : '') + (razorpay ? ' https://checkout.razorpay.com' : '') + adScripts,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://vitals.vercel-insights.com${phConnect}${clerkConnect}${cashfreeFrames}${razorpayHosts}${adConnect}${isDev ? ' ws:' : ''}`,
    `frame-src https://www.google.com https://maps.google.com${clerkFrame}${cashfreeFrames}${razorpayHosts}${adFrames}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self'${cashfreeFrames}${razorpayHosts}`,
  ].join('; ');
}
