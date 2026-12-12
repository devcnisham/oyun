import { describe, expect, test } from 'vitest';
import { balanceDue, onlineCollected } from './reports';
import type { Booking } from '@/modules/shared/database/types';

const booking = (over: Partial<Booking>) => ({ status: 'confirmed', source: 'online', paymentMode: 'advance', amountPaid: 200, pricing: { total: 650 }, ...over }) as Booking;

describe('balance due at the desk', () => {
  test('is the rest of a part payment', () => expect(balanceDue(booking({}))).toBe(450));
  test('is nothing once paid in full, or checked in', () => {
    expect(balanceDue(booking({ amountPaid: 650 }))).toBe(0);
    expect(balanceDue(booking({ status: 'checked_in' }))).toBe(0);
  });
  test('is the whole price for an unpaid walk-in', () => expect(balanceDue(booking({ source: 'walk_in', paymentMode: 'venue', amountPaid: 0 }))).toBe(650));
  test('clears when the desk takes an online balance, without counting it as collected online', () => {
    const paid = booking({ cashCollected: { amount: 450, at: '', by: 'desk' } });
    expect(balanceDue(paid)).toBe(0);
    expect(onlineCollected(paid)).toBe(200);
  });
});
