import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: 'demo.oyun.co.in' }) }));

afterEach(() => vi.unstubAllEnvs());

describe('demo site', () => {
  test('shows a clear test-mode banner only on a demo deployment', async () => {
    const { default: DemoBanner } = await import('@/modules/shared/frontend/DemoBanner');
    expect(renderToStaticMarkup(<DemoBanner />)).toBe('');
    vi.stubEnv('DEMO_MODE', 'true');
    const html = renderToStaticMarkup(<DemoBanner />);
    expect(html).toContain('Demo site');
    expect(html).toContain('no real money');
    expect(html).toContain('role="note"');
  });

  test('keeps search engines out of the demo site', async () => {
    const { default: robots } = await import('@/app/robots');
    vi.stubEnv('DEMO_MODE', 'true');
    expect(await robots()).toEqual({ rules: [{ userAgent: '*', disallow: '/' }] });
    vi.stubEnv('DEMO_MODE', '');
    expect((await robots()).sitemap).toBeTruthy();
  });

  test('the page metadata says noindex on a demo deployment', async () => {
    const { pageRobots } = await import('@/modules/shared/backend/demo');
    expect(pageRobots({})).toMatchObject({ index: true });
    expect(pageRobots({ DEMO_MODE: 'true' })).toEqual({ index: false, follow: false });
  });
});
