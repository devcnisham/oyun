import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCsp } from '../../modules/shared/backend/csp';
import { posthogKey } from '../../modules/shared/backend/posthog';
import { reportError } from '../../modules/shared/backend/monitoring';

const DSN = 'https://abc123key@o99.ingest.de.sentry.io/4242';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('PostHog', () => {
  it('is off by default: no key, no hosts in the CSP', () => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', '');
    expect(posthogKey()).toBeNull();
    expect(buildCsp('abc', false)).not.toContain('posthog');
  });

  it('only accepts a phc_ project key', () => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'not-a-key');
    expect(posthogKey()).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_AbC123');
    expect(posthogKey()).toBe('phc_AbC123');
  });

  it('when on, the CSP allows PostHog scripts and requests', () => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_AbC123');
    const csp = buildCsp('abc', false);
    expect(csp).toMatch(/script-src [^;]*https:\/\/us-assets\.i\.posthog\.com/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/us\.i\.posthog\.com/);
  });

  it('loads only after cookie consent, and the privacy page says so', () => {
    const analytics = readFileSync('src/modules/web/frontend/consent/ConsentAnalytics.tsx', 'utf8');
    expect(analytics).toContain('posthogKey');
    const layout = readFileSync('src/app/layout.tsx', 'utf8');
    expect(layout).not.toContain('posthog');
    const privacy = readFileSync('src/app/(main)/privacy/page.tsx', 'utf8');
    expect(privacy).toContain('PostHog');
  });
});

describe('Sentry', () => {
  it('sends an error to Sentry, without the query string, and only once for a repeat', async () => {
    vi.stubEnv('SENTRY_DSN', DSN);
    vi.stubEnv('ERROR_WEBHOOK_URL', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null));

    const report = { source: 'client' as const, message: 'sentry-test boom', path: '/arenas/x?token=secret' };
    await reportError(report);
    await reportError(report);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://o99.ingest.de.sentry.io/api/4242/store/?sentry_key=abc123key&sentry_version=7');
    const body = JSON.parse(String(init?.body));
    expect(body.message).toBe('sentry-test boom');
    expect(body.level).toBe('error');
    expect(body.tags.source).toBe('client');
    expect(JSON.stringify(body)).not.toContain('secret');
  });

  it('does nothing without a DSN', async () => {
    vi.stubEnv('SENTRY_DSN', '');
    vi.stubEnv('ERROR_WEBHOOK_URL', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null));
    await reportError({ source: 'server', message: 'sentry-test no dsn' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores a DSN that is not https', async () => {
    vi.stubEnv('SENTRY_DSN', 'http://abc@o99.ingest.sentry.io/4242');
    vi.stubEnv('ERROR_WEBHOOK_URL', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null));
    await reportError({ source: 'server', message: 'sentry-test http dsn' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
