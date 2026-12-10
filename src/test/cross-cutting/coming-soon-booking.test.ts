import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { COMING_SOON_MESSAGE, bookingsOpen } from '../../modules/shared/backend/listing';

import { LAUNCH_AT } from '../../modules/shared/backend/hosts';

const live = { VERCEL_ENV: 'production' };

describe('bookingsOpen (venues not officially listed yet)', () => {
  it('stays open on a laptop and on preview deployments', () => {
    expect(bookingsOpen('any-venue', {})).toBe(true);
    expect(bookingsOpen('any-venue', { VERCEL_ENV: 'development' })).toBe(true);
    expect(bookingsOpen('any-venue', { VERCEL_ENV: 'preview' })).toBe(true);
  });

  it('is closed on the live site unless the venue is listed', () => {
    expect(bookingsOpen('any-venue', live)).toBe(false);
    expect(bookingsOpen('any-venue', { ...live, LISTED_TURF_IDS: '' })).toBe(false);
  });

  it('opens only the venues named in LISTED_TURF_IDS', () => {
    const env = { ...live, LISTED_TURF_IDS: 'goal-arena, kadri-park ' };
    expect(bookingsOpen('goal-arena', env, LAUNCH_AT)).toBe(true);
    expect(bookingsOpen('kadri-park', env, LAUNCH_AT)).toBe(true);
    expect(bookingsOpen('other', env, LAUNCH_AT)).toBe(false);
  });

  it('opens every venue with *', () => {
    expect(bookingsOpen('other', { ...live, LISTED_TURF_IDS: '*' }, LAUNCH_AT)).toBe(true);
  });

  it('keeps reservations closed before midnight even when every venue is listed', () => {
    const env = { ...live, LISTED_TURF_IDS: '*', LAUNCH_OPEN: 'true' };
    expect(bookingsOpen('any-venue', env, LAUNCH_AT - 1)).toBe(false);
    expect(bookingsOpen('any-venue', env, LAUNCH_AT)).toBe(true);
    expect(bookingsOpen('any-venue', { ...env, DEMO_MODE: 'true' }, LAUNCH_AT - 1)).toBe(true);
  });

  it('has a plain message for players', () => {
    expect(COMING_SOON_MESSAGE).toMatch(/not yet listed|coming soon/i);
  });
});

describe('wiring', () => {
  const read = (f: string) => readFileSync(f, 'utf8');

  it('refuses holds and bookings on the server, so the popup cannot be skipped', () => {
    const src = read('src/modules/web/backend/booking-actions.ts');
    expect(src).toContain('bookingsOpen(turfId)');
    expect(src).toContain('bookingsOpen(String(req.turfId))');
    expect(src).toContain('COMING_SOON_MESSAGE');
  });

  it('shows the popup instead of holding slots when the venue is not open', () => {
    const flow = read('src/modules/web/frontend/main/arenas/id/BookingFlow.tsx');
    expect(flow).toContain('comingSoon');
    expect(flow).toContain('ComingSoonDialog');
    const detail = read('src/modules/web/frontend/main/arenas/id/TurfDetail.tsx');
    expect(detail).toContain('comingSoon');
    const page = read('src/app/(main)/arenas/[id]/page.tsx');
    expect(page).toContain('bookingsOpen(turf.id)');
  });
});
