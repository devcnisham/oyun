import { describe, expect, test } from 'vitest';
import { byPlayTime, courtsOf, hoursBetween, playingDay, slotConflict, spaceName, spacesOf } from '@/modules/shared/lib/courts';
import { buildQuote, getSlots } from '@/modules/shared/lib/pricing';
import { bookingRevenue, payoutWeeks } from '@/modules/shared/lib/reports';
import type { Booking, Database, SlotBlock, Turf } from '@/modules/shared/database/types';

const court = (id: string, sort: number, extra = {}) => ({ id, venueId: 't', name: `Court ${sort + 1}`, sort, active: true, ...extra });
const turf = { id: 't', openTime: '06:00', closeTime: '23:00', pricePerHour: 500, sports: ['Badminton'], formats: [], partnerId: 'p', commissionPercent: 10, resources: [court('c1', 0), court('c2', 1, { pricePerHour: 300 })] } as unknown as Turf;
const late = { ...turf, openTime: '18:00', closeTime: '02:00' } as Turf;
const booking = (o: Partial<Booking>) => ({ id: 'b', turfId: 't', date: '2026-12-31', hour: 18, status: 'confirmed', source: 'online', paymentMode: 'advance', amountPaid: 150, pricing: { total: 1000 }, ...o }) as Booking;
const noRules = { peakEnabled: false, weekendEnabled: false, lastMinuteEnabled: false };
const store = (bookings: Booking[], blocks: Partial<SlotBlock>[] = [], venue = turf) =>
  ({ turfs: [venue], bookings, blocks, holds: [], offers: [], addOns: [], players: [], promoCodes: [], partners: [], payouts: [], pricing: { t: noRules }, settings: { gstPercent: 18, commissionPercent: 10, advancePercent: 10, platformOffers: [] } }) as unknown as Database;
const now = { date: '2026-12-31', hour: 10, minute: 0 };
const at = (db: Database, hour: number, courtId?: string) => getSlots(db, db.turfs[0], '2026-12-31', now, null, true, 'full', undefined, courtId).find((s) => s.hour === hour)!;

describe('courts', () => {
  test('a venue lists its courts only when it has more than one, and never the removed ones', () => {
    expect(courtsOf(turf).map((c) => [c.name, c.pricePerHour])).toEqual([['Court 1', 500], ['Court 2', 300]]);
    expect(courtsOf({ ...turf, resources: [court('c1', 0), court('c2', 1, { active: false })] })).toEqual([]);
    expect(courtsOf({ ...turf, halfPitch: true })).toEqual([]);
    expect(spacesOf({ ...turf, halfPitch: true }).map((s) => s.value)).toEqual(['', 'A', 'B']);
  });

  test('a booking on one court leaves the other free, and closes the whole-venue slot players see', () => {
    const db = store([booking({ courtId: 'c1' })]);
    expect(at(db, 18, 'c1').available).toBe(false);
    expect(at(db, 18, 'c2').available).toBe(true);
    expect(at(db, 18).available).toBe(false);
  });

  test('a booking without a court takes every court, for every hour it lasts', () => {
    const db = store([booking({ hours: [18, 19] })]);
    for (const c of ['c1', 'c2']) for (const h of [18, 19]) expect(at(db, h, c).available).toBe(false);
    expect(at(db, 20, 'c1').available).toBe(true);
  });

  test('each court is quoted at its own price', () => {
    const quote = (courtId: string) => buildQuote(store([]), { turfId: 't', date: '2026-12-31', hour: 18, courtId, source: 'walk_in' }, now)!.breakdown.total;
    expect([quote('c1'), quote('c2')]).toEqual([500, 300]);
  });

  test('blocking respects bookings and blocks on the same court only, and sees every hour of a long booking', () => {
    const db = store([booking({ courtId: 'c1', hours: [18, 19] })], [{ turfId: 't', date: '2026-12-31', hour: 20, courtId: 'c2' }]);
    const conflict = (hour: number, courtId?: string) => slotConflict(db, { turfId: 't', date: '2026-12-31', hour, courtId });
    expect(conflict(19, 'c1')).toBe('booked');
    expect(conflict(19, 'c2')).toBeNull();
    expect(conflict(19)).toBe('booked');
    expect(conflict(20, 'c2')).toBe('blocked');
    expect(conflict(20, 'c1')).toBeNull();
  });

  test('a removed court still names its old bookings', () => {
    expect(spaceName({ ...turf, resources: [court('c1', 0, { active: false })] }, { courtId: 'c1' })).toBe('Court 1');
  });
});

describe('venues that close after midnight', () => {
  test('until closing, the desk is still on the evening before', () => {
    expect(playingDay(late, { date: '2027-01-01', hour: 1 })).toBe('2026-12-31');
    expect(playingDay(late, { date: '2027-01-01', hour: 2 })).toBe('2027-01-01');
    expect(playingDay(turf, { date: '2027-01-01', hour: 1 })).toBe('2027-01-01');
  });

  test('1 AM sorts after 11 PM, and a range can cross midnight', () => {
    expect([booking({ hour: 1 }), booking({ hour: 23 })].sort(byPlayTime(late)).map((b) => b.hour)).toEqual([23, 1]);
    expect(hoursBetween(late, 22, 2)).toEqual([22, 23, 0, 1]);
    expect(hoursBetween(late, 22, 24)).toEqual([22, 23]);
    expect(hoursBetween(turf, 6, 9)).toEqual([6, 7, 8]);
    expect(hoursBetween(turf, 9, 6)).toEqual([]);
    expect(hoursBetween({ ...turf, openTime: '00:00', closeTime: '00:00' }, 0, 24)).toHaveLength(24);
  });
});

describe('money', () => {
  test('a no-show keeps what the desk had already taken', () => {
    expect(bookingRevenue(booking({ status: 'no_show', cashCollected: { amount: 850, at: '', by: '' } }))).toBe(1000);
  });

  test('a week is paid only when a payout record says so', () => {
    const db = store([booking({ date: '2026-12-15' })]);
    const week = () => payoutWeeks(db, turf, '2026-12-31', 4).find((w) => w.weekStart === '2026-12-14')!;
    expect(week()).toMatchObject({ status: 'awaiting', paidOut: 0 });
    db.payouts = [{ turfId: 't', periodStart: '2026-12-14', status: 'paid', net: 132, utr: 'UTR1' }] as Database['payouts'];
    expect(week()).toMatchObject({ status: 'paid', paidOut: 132, utr: 'UTR1' });
    expect(payoutWeeks(db, turf, '2026-12-31', 4)[1].status).toBe('nothing_due');
  });
});
