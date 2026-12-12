import { describe, expect, test } from 'vitest';
import { bookingRevenue, dayTally } from './reports';
import type { Booking } from '@/modules/shared/database/types';

const b = (over: Partial<Booking>) => ({ status: 'confirmed', source: 'online', paymentMode: 'advance', amountPaid: 200, pricing: { total: 650 }, ...over }) as Booking;
const desk = (amount: number) => ({ amount, at: '', by: 'desk' });

describe('revenue counts money the desk has taken straight away', () => {
  test('an online part payment adds the balance when marked paid', () => {
    expect(bookingRevenue(b({}))).toBe(200);
    expect(bookingRevenue(b({ cashCollected: desk(450) }))).toBe(650);
  });
  test('an unpaid walk-in counts once paid, and a paid-up one is not counted twice', () => {
    expect(bookingRevenue(b({ source: 'walk_in', paymentMode: 'venue', amountPaid: 0 }))).toBe(0);
    expect(bookingRevenue(b({ source: 'walk_in', paymentMode: 'venue', amountPaid: 650, cashCollected: desk(650) }))).toBe(650);
  });
  test('checked in is the full price and cancelled is nothing', () => {
    expect(bookingRevenue(b({ status: 'checked_in' }))).toBe(650);
    expect(bookingRevenue(b({ status: 'cancelled' }))).toBe(0);
  });
});

describe('the end-of-day tally', () => {
  test('splits cash, UPI, desk balances, online money and what is still owed', () => {
    const tally = dayTally([
      b({ source: 'walk_in', paymentMode: 'cash', amountPaid: 500, pricing: { total: 500 } as Booking['pricing'] }),
      b({ source: 'walk_in', paymentMode: 'upi', amountPaid: 650 }),
      b({ source: 'walk_in', paymentMode: 'venue', amountPaid: 650, cashCollected: desk(650) }),
      b({ paymentMode: 'full', amountPaid: 650 }),
      b({}), // online advance of 200, 450 owed
      b({ status: 'cancelled', source: 'walk_in', paymentMode: 'cash', amountPaid: 650 }),
    ]);
    expect(tally).toEqual({ cash: 500, upi: 650, desk: 650, online: 850, owed: 450 });
  });
  test('is all zero for an empty day', () => expect(dayTally([])).toEqual({ cash: 0, upi: 0, desk: 0, online: 0, owed: 0 }));
});
