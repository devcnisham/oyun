import { describe, expect, it } from 'vitest';

import nextConfig from '../../../next.config';
import { SPORT_FAQS } from '../../modules/web/lib/sport-faqs';

describe('addresses Google has indexed', () => {
  it.each(['/turfs/mangalore', '/turfs/kadri', '/curated'])('%s redirects to the venue list', async (source) => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source, destination: '/arenas', permanent: false });
  });

  it('sport FAQs use the OYUN name', () => {
    expect(JSON.stringify(SPORT_FAQS)).not.toContain('Slot Arena');
  });
});
