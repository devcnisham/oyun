import { afterEach, describe, expect, it, vi } from 'vitest';

import nextConfig from '../../../next.config';
import sitemap from '../../app/sitemap';

afterEach(() => vi.unstubAllEnvs());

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
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).not.toContain('/');
    expect(urls).toContain('/arenas');
  });

  it('lists the homepage in the sitemap by default', async () => {
    vi.stubEnv('HOME_PAUSED', '');
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain('/');
  });
});
