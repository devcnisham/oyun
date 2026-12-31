import { afterEach, describe, expect, it, vi } from 'vitest';

import nextConfig from '../../../next.config';
import sitemap from '../../app/sitemap';
import { LAUNCH_AT } from '../../modules/shared/backend/hosts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('HOME_PAUSED switch', () => {
  it('leaves the homepage alone by default', async () => {
    vi.stubEnv('HOME_PAUSED', '');
    const redirects = await nextConfig.redirects!();
    expect(redirects.find((r) => r.source === '/')).toBeUndefined();
  });

  it('sends / to the venue list with a temporary redirect when on', async () => {
    vi.stubEnv('HOME_PAUSED', '1');
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source: '/', destination: '/arenas', permanent: false });
  });

  it('keeps the redirecting address out of the sitemap when on', async () => {
    vi.stubEnv('HOME_PAUSED', '1');
    vi.setSystemTime(LAUNCH_AT);
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).not.toContain('/');
    expect(urls).toContain('/arenas');
  });

  it('lists the homepage in the sitemap by default', async () => {
    vi.stubEnv('HOME_PAUSED', '');
    vi.setSystemTime(LAUNCH_AT);
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain('/');
  });
  it('lists only the countdown and the pages it links to before launch', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('LAUNCH_OPEN', 'true');
    vi.setSystemTime(LAUNCH_AT - 1);
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toEqual(['/countdown', '/lets-partner', '/blog', '/news', '/about', '/guides', '/faq', '/privacy', '/terms']);
  });
});
