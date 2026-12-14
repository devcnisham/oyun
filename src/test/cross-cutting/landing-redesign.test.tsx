import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import LandingPage from '../../app/(launch)/landing/page';
import { listPublicTurfs } from '../../modules/web/database/queries';

// The Browse button reads the router, which only exists inside a running app
vi.mock('next/navigation', async (original) => ({ ...(await original<typeof import('next/navigation')>()), useRouter: () => ({ push: () => {} }) }));

describe('redesigned landing page', async () => {
  const html = renderToStaticMarkup(await LandingPage());
  const turfs = await listPublicTurfs();

  it.each([['false', '/arenas'], ['true', '/booking']])('renders both Browse links with DEMO_MODE=%s', async (demo, target) => {
    vi.stubEnv('DEMO_MODE', demo);
    try {
      const markup = renderToStaticMarkup(await LandingPage());
      const links = markup.match(/<a\b[^>]*>Browse<\/a>/g) ?? [];
      expect(links).toHaveLength(2);
      for (const link of links) expect(link).toContain(`href="${target}"`);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('has one h1 and the new headline', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    // Each word is wrapped for the reveal animation, so compare the text without tags
    const heading = html.match(/<h1[\s\S]*?<\/h1>/)![0].replace(/<br\/?>/g, ' ').replace(/<[^>]+>/g, '');
    expect(heading).toContain('Find your pitch.');
    expect(heading).toContain('Play your way.');
  });

  it('no longer shows the notify-me box', () => {
    expect(html).not.toContain('Be first on the ground');
  });

  it('lists real venues with crawlable links and no prices', () => {
    const first = turfs[0];
    expect(html).toContain(`href="/arenas/${first.id}"`);
    expect(html).toContain(first.name);
    expect(html).not.toContain('/hr');
    expect(html).not.toContain('₹');
  });

  it('keeps the venue owner section and does not invent claims', () => {
    expect(html).toContain('>Partner<');
    expect(html).not.toMatch(/\d[\d,]* (players|bookings|reviews)/i);
  });

  it('drops the how-it-works section', () => {
    expect(html).not.toContain('From browsing to playing');
    expect(html).not.toContain('Get ready to play');
  });

  it('preloads the hero image for phones and for wider screens so it starts downloading early', () => {
    const links = html.match(/<link[^>]*rel="preload"[^>]*>/g) ?? [];
    const hero = links.filter(link => link.includes('as="image"') && link.includes('night-football'));
    expect(hero).toHaveLength(2);
    expect(hero.some(link => link.includes('night-football-mobile-480.avif') && link.includes('max-width: 480px'))).toBe(true);
    expect(hero.some(link => link.includes('night-football-640.avif') && link.includes('min-width: 481px'))).toBe(true);
    expect(hero.every(link => /fetchPriority="high"|fetchpriority="high"/i.test(link))).toBe(true);
  });
});
