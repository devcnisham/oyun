// The desk works court by court: booking, blocking, removing a court, and settling a visit nobody checked in.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { makeBooking, makeDb } from '@/test/fixtures';
import { addDays, istNow } from '@/modules/shared/lib/time';
import type { Database } from '@/modules/shared/database/types';

const state = vi.hoisted(() => ({ db: null as unknown, ids: 0 }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: () => {} }) }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/modules/shared/backend/partner-auth', () => ({
  AccessError: class extends Error {},
  TURF_COOKIE: 'c',
  getPartnerContext: async () => null,
  requirePartnerAction: async () => ({ partner: { id: 'p' }, userName: 'Desk', turf: (state.db as Database).turfs[0], can: () => true }),
}));
vi.mock('@/modules/shared/database/store', () => ({
  getDb: async () => state.db,
  mutate: async (fn: (db: Database) => unknown) => {
    const copy = structuredClone(state.db as Database);
    const result = await fn(copy);
    state.db = copy;
    return result;
  },
  newId: (prefix: string) => `${prefix}_${++state.ids}`,
  newBookingCode: () => `SA-NEW${++state.ids}`,
}));
import { addCourtResource, blockRange, blockSlot, cancelBooking, createWalkIn, deleteCourtResource, markNoShow, markPlayed, updateCourtResource } from '@/modules/partner/backend/partner-actions';

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const db = () => state.db as Database;
const today = istNow().date;
const tomorrow = addDays(today, 1);
const court = (name: string) => db().turfs[0].resources!.find((r) => r.name === name)!;
const walkIn = (space: string, extra = {}) => createWalkIn(null, form({ name: 'Asha', phone: '9876500000', date: tomorrow, hour: '10', space, paymentMode: 'cash', ...extra }));

beforeEach(async () => {
  const base = makeDb().db;
  Object.assign(base.turfs[0], { openTime: '06:00', closeTime: '23:00', pricePerHour: 500, halfPitch: false, resources: undefined, bookables: undefined });
  base.bookings = [];
  base.blocks = [];
  state.db = base;
  await addCourtResource(null, form({ name: 'Badminton 1', sport: 'Badminton', pricePerHour: '300' }));
});

describe('courts at the desk', () => {
  test('adding a second court keeps the first one, which was the venue itself', () => {
    expect(db().turfs[0].resources).toHaveLength(2);
    expect(court('Badminton 1')).toMatchObject({ sport: 'Badminton', pricePerHour: 300, active: true });
  });

  test('both courts can be booked in the same hour, each once, at its own price', async () => {
    const [main, badminton] = db().turfs[0].resources!;
    expect((await walkIn(main.id))?.ok).toBeTruthy();
    expect((await walkIn(badminton.id))?.ok).toContain('Badminton 1');
    expect((await walkIn(badminton.id))?.error).toBeTruthy();
    expect(db().bookings.map((b) => b.courtId)).toEqual([main.id, badminton.id]);
    expect(db().bookings[1].pricing.basePrice).toBe(300);
  });

  test('a booking must name a real court', async () => {
    expect((await walkIn(''))?.error).toBe('Pick a court');
    expect((await walkIn('someone-elses-court'))?.error).toBe('Pick a court');
    expect(db().bookings).toHaveLength(0);
  });

  test('blocking one court leaves the other open; blocking the venue needs every court free', async () => {
    const id = court('Badminton 1').id;
    expect((await blockSlot(null, form({ date: tomorrow, hour: '10', courtId: id, reason: 'net' })))?.ok).toContain('Badminton 1');
    expect((await walkIn(id))?.error).toBeTruthy();
    expect((await walkIn(db().turfs[0].resources![0].id))?.ok).toBeTruthy();
    expect((await blockSlot(null, form({ date: tomorrow, hour: '10', reason: 'event' })))?.error).toContain('already has a booking');
  });

  test('a block cannot be put on the second hour of a long booking', async () => {
    db().bookings.push(makeBooking({ turfId: db().turfs[0].id, date: tomorrow, hour: 18, hours: [18, 19], status: 'confirmed' }));
    expect((await blockSlot(null, form({ date: tomorrow, hour: '19', reason: 'x' })))?.error).toContain('already has a booking');
  });

  test('a late venue can bulk block across midnight', async () => {
    Object.assign(db().turfs[0], { openTime: '18:00', closeTime: '02:00' });
    const res = await blockRange(null, form({ from: tomorrow, to: tomorrow, hourFrom: '22', hourTo: '2', reason: 'event' }));
    expect(res?.ok).toContain('Blocked 4 slots');
    expect(db().blocks.map((b) => b.hour)).toEqual([22, 23, 0, 1]);
  });

  test('a court with an upcoming booking cannot be removed; without one it is kept for the records', async () => {
    const id = court('Badminton 1').id;
    await walkIn(id);
    expect((await deleteCourtResource(null, form({ resourceId: id })))?.error).toContain('is booked on');
    await cancelBooking(null, form({ bookingId: db().bookings[0].id }));
    expect((await deleteCourtResource(null, form({ resourceId: id })))?.ok).toBeTruthy();
    expect(court('Badminton 1').active).toBe(false);
    expect((await deleteCourtResource(null, form({ resourceId: db().turfs[0].resources![0].id })))?.error).toContain('at least one');
  });

  test('two courts cannot share a name', async () => {
    expect((await addCourtResource(null, form({ name: 'badminton 1', pricePerHour: '300' })))?.error).toContain('already have');
    expect((await updateCourtResource(null, form({ resourceId: court('Badminton 1').id, name: 'Badminton 1', pricePerHour: '350' })))?.ok).toBeTruthy();
    expect(court('Badminton 1').pricePerHour).toBe(350);
  });
});

describe('halves of a split pitch', () => {
  test('the desk can book one half and then the other', async () => {
    Object.assign(db().turfs[0], { halfPitch: true, resources: undefined });
    expect((await walkIn('A'))?.ok).toBeTruthy();
    expect((await walkIn('A'))?.error).toBeTruthy();
    expect((await walkIn('B'))?.ok).toBeTruthy();
    expect(db().bookings.map((b) => b.pitch)).toEqual(['A', 'B']);
  });
});

describe('money and visits', () => {
  test('cancelling a paid walk-in tells the desk to give the cash back', async () => {
    await walkIn(court('Badminton 1').id);
    expect((await cancelBooking(null, form({ bookingId: db().bookings[0].id })))?.ok).toMatch(/Give back the ₹\d+/);
  });

  test('a missed check-in can be settled as played, with the balance', async () => {
    db().bookings.push(makeBooking({ id: 'old', turfId: db().turfs[0].id, date: addDays(today, -1), hour: 10, status: 'confirmed', source: 'walk_in', paymentMode: 'venue', amountPaid: 0 }));
    expect((await markPlayed(null, form({ bookingId: 'old' })))?.ok).toBeTruthy();
    const b = db().bookings[0];
    expect(b).toMatchObject({ status: 'checked_in', amountPaid: b.pricing.total, cashCollected: { amount: b.pricing.total } });
  });

  test('played is refused before the slot is over, and long after it', async () => {
    db().bookings.push(makeBooking({ id: 'next', turfId: db().turfs[0].id, date: tomorrow, hour: 10, status: 'confirmed' }), makeBooking({ id: 'ages', turfId: db().turfs[0].id, date: addDays(today, -9), hour: 10, status: 'confirmed' }));
    expect((await markPlayed(null, form({ bookingId: 'next' })))?.error).toContain('not over');
    expect((await markPlayed(null, form({ bookingId: 'ages' })))?.error).toContain('7 days');
  });

  test('a 1 AM booking tonight is not a no-show this evening', async () => {
    Object.assign(db().turfs[0], { openTime: '18:00', closeTime: '02:00' });
    // 1 AM belongs to tomorrow's calendar date, so it is always still ahead of us
    db().bookings.push(makeBooking({ id: 'late', turfId: db().turfs[0].id, date: today, hour: 1, status: 'confirmed' }));
    expect((await markNoShow(null, form({ bookingId: 'late' })))?.error).toContain('once the slot has started');
  });
});
