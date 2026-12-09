import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import LandingPage from '../../app/(launch)/landing/page';
import { listPublicTurfs } from '../../modules/web/database/queries';

describe('redesigned landing page', async () => {
  const html = renderToStaticMarkup(await LandingPage());
  const turfs = await listPublicTurfs();

  it('has one h1 and the new headline', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('Find your pitch');
  });

  it('asks for a mobile number or email to hear when booking opens', () => {
    expect(html).toContain('Be first on the ground');
    expect(html).toMatch(/<form[^>]*>/);
    expect(html).toContain('Mobile number or email');
    expect(html).toContain('Notify me');
  });

  it('lists real venues with crawlable links and no prices', () => {
    const first = turfs[0];
    expect(html).toContain(`href="/arenas/${first.id}"`);
    expect(html).toContain(first.name);
    expect(html).not.toContain('/hr');
    expect(html).not.toContain('₹');
  });

  it('keeps the venue owner section and does not invent claims', () => {
    expect(html).toContain('List your venue');
    expect(html).not.toMatch(/\d[\d,]* (players|bookings|reviews)/i);
  });

  it('drops the how-it-works section', () => {
    expect(html).not.toContain('From browsing to playing');
    expect(html).not.toContain('Get ready to play');
  });
});
