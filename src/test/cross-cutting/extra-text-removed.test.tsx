import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { seed } from '../../modules/shared/database/seed';
import Footer from '../../modules/web/frontend/Footer';
import VenueCard from '../../modules/web/frontend/main/_booking/VenueCard';

const turf = { ...seed().turfs[0], availableToday: 9 };

describe('extra text removed from the site', () => {
  it('venue cards no longer show a slot count', () => {
    const html = renderToStaticMarkup(<VenueCard turf={turf} />);
    expect(html).not.toContain('slots open today');
    expect(html).not.toContain('Check upcoming availability');
    expect(html).toContain(turf.name);
  });

  it('the footer no longer shows the descriptive blurb but keeps its links', () => {
    const html = renderToStaticMarkup(<Footer supportEmail="help@example.com" />);
    expect(html).not.toContain('Discover and book venues and courts near you');
    expect(html).toContain('All rights reserved');
    expect(html).toContain('help@example.com');
  });
});
