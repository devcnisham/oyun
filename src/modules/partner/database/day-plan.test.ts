import { describe, expect, test } from 'vitest';
import { dayPlan, hoursLeft, todaysBookings } from '@/modules/partner/database/day-plan';
import { makeBooking, makeDb } from '@/test/fixtures';
import type { Booking, Turf } from '@/modules/shared/database/types';

const now = { date: '2026-12-31', hour: 14, minute: 20 };
const rupees = (n: number) => `₹${n}`;
function venue(turfFields: Partial<Turf>, bookings: Partial<Booking>[]) {
  const { db } = makeDb();
  Object.assign(db.turfs[0], { openTime: '06:00', closeTime: '23:00' }, turfFields);
  db.bookings = bookings.map((b, i) => makeBooking({ id: `b${i}`, turfId: db.turfs[0].id, date: now.date, ...b }));
  const plan = dayPlan(db, db.turfs[0], now, rupees);
  return { db, plan, at: (hour: number) => plan.find((h) => h.hour === hour)! };
}
const courts = [0, 1, 2].map((i) => ({ id: `c${i}`, venueId: 't', name: `Court ${i + 1}`, sort: i, active: true }));

describe('dayPlan', () => {
  test('a two hour booking fills both hours', () => {
    const { at } = venue({}, [{ hour: 16, hours: [16, 17], customerName: 'Asha Rao' }]);
    expect([at(16).label, at(17).label, at(18).label]).toEqual(['Asha', 'Asha', 'Free']);
    expect(at(17).state).toBe('booked');
  });

  test('a no-show who never paid is not called paid', () => {
    const { at } = venue({}, [{ hour: 12, status: 'no_show', source: 'walk_in', paymentMode: 'venue', amountPaid: 0 }]);
    expect(at(12).tag).toEqual({ text: 'No-show', tone: 'missed' });
  });

  test('the hour that has started can still be sold; earlier ones have passed', () => {
    const { at } = venue({}, []);
    expect([at(13).state, at(14).state]).toEqual(['past', 'free']);
  });

  test('with three courts, one booking leaves the hour partly free', () => {
    const { at, plan } = venue({ resources: courts }, [{ hour: 18, courtId: 'c0' }, { hour: 19, courtId: 'c0' }, { hour: 19, courtId: 'c1' }, { hour: 19, courtId: 'c2' }]);
    expect(at(18)).toMatchObject({ state: 'part', label: '1 of 3 booked' });
    expect(at(19)).toMatchObject({ state: 'booked', label: '3 of 3 booked' });
    expect(hoursLeft(plan)).toBe(8); // 2 PM to 11 PM is nine hours, one of them full
  });

  test('after midnight the desk still sees the evening it is working, in playing order', () => {
    const { db } = venue({ openTime: '18:00', closeTime: '02:00' }, [{ hour: 1 }, { hour: 23 }]);
    const atOne = { date: '2027-01-01', hour: 1, minute: 0 };
    expect(todaysBookings(db, db.turfs[0], atOne).map((b) => b.hour)).toEqual([23, 1]);
  });
});
