/** PostHog project key (public, phc_...). Null when unset or malformed, which keeps PostHog fully off. */
export function posthogKey(): string | null {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '';
  return /^phc_[A-Za-z0-9]+$/.test(key) ? key : null;
}

export const POSTHOG_HOST = 'https://us.i.posthog.com';
export const POSTHOG_ASSETS = 'https://us-assets.i.posthog.com';
