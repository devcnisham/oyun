import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ListTurfPage from '../../app/(main)/lets-partner/page';

describe('simplified list-turf page', () => {
  const html = renderToStaticMarkup(<ListTurfPage />);

  it('has one heading that says Partner, then the form', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Partner<\/h1>/);
    expect(html).not.toContain('List Your Venue on OYUN');
    expect(html).toContain('Full Name *');
  });

  it('drops the benefit blocks, the illustration and the process section', () => {
    for (const gone of ['Your ground', 'A clearer view', 'Get discovered', 'Own your calendar', 'Welcome your players', 'A few details']) {
      expect(html, gone).not.toContain(gone);
    }
  });

  it('keeps the partner sign-in link for existing owners', () => {
    expect(html).toContain('href="/partner/login"');
  });
});
