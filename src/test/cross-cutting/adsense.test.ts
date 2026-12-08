import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCsp } from '../../modules/shared/backend/csp';
import { adSlot, adsEnabled } from '../../modules/shared/backend/ads';

afterEach(() => vi.unstubAllEnvs());

describe('Google ads switch', () => {
  it('is off by default: no ad hosts, no slots', () => {
    vi.stubEnv('NEXT_PUBLIC_ADSENSE_ENABLED', '');
    vi.stubEnv('NEXT_PUBLIC_ADSENSE_SLOT_BANNER', '123');
    expect(adsEnabled()).toBe(false);
    expect(adSlot('banner')).toBeNull();
    expect(buildCsp(undefined, false)).not.toContain('googlesyndication');
  });

  it('when on, uses numeric slot ids and allows ad hosts', () => {
    vi.stubEnv('NEXT_PUBLIC_ADSENSE_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_ADSENSE_SLOT_BANNER', '1234567890');
    vi.stubEnv('NEXT_PUBLIC_ADSENSE_SLOT_CARD', 'not-a-slot');
    expect(adSlot('banner')).toBe('1234567890');
    expect(adSlot('card')).toBeNull();
    const csp = buildCsp('abc', false);
    expect(csp).toMatch(/script-src [^;]*https:\/\/pagead2\.googlesyndication\.com/);
    expect(csp).toMatch(/frame-src [^;]*https:\/\/googleads\.g\.doubleclick\.net/);
  });

  it('covers the home page slots through the shared placement', () => {
    const read = (f: string) => readFileSync(`src/modules/web/frontend/main/_booking/${f}`, 'utf8');
    expect(read('BookingHome.tsx')).toContain('id="home-leaderboard"');
    expect(read('AdPlacement.tsx')).toContain('<AdUnit');
  });

  it('loads Google ads only after "Accept all"', () => {
    expect(readFileSync('src/modules/web/frontend/main/_booking/AdPlacement.tsx', 'utf8')).toContain("consent === 'all'");
  });
});
