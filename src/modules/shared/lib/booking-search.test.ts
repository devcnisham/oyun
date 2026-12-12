import { describe, expect, test } from 'vitest';
import { matchBookings } from './booking-search';
import type { Booking } from '@/modules/shared/database/types';

const b = (id: string, over: Partial<Booking>) => ({ id, customerName: 'Rahul', customerPhone: '9000000001', code: 'SA-AAAA11', date: '2026-12-12', hour: 18, status: 'confirmed', createdAt: '2026-12-01T00:00:00Z', ...over }) as Booking;

describe('searching bookings from the top bar', () => {
  const list = [
    b('1', { customerName: 'Rahul Shetty', code: 'SA-AAAA11' }),
    b('2', { customerName: 'Sarosh', customerPhone: '9900193914', code: 'SA-BBBB22', date: '2026-12-13' }),
    b('3', { customerName: 'Rahila', code: 'SA-CCCC33', createdAt: '2026-12-05T00:00:00Z' }),
  ];
  test('finds by name, phone or code, ignoring case', () => {
    expect(matchBookings(list, 'rahul').map((x) => x.id)).toEqual(['1']);
    expect(matchBookings(list, '9900193').map((x) => x.id)).toEqual(['2']);
    expect(matchBookings(list, 'sa-cccc').map((x) => x.id)).toEqual(['3']);
  });
  test('asks for at least two characters', () => expect(matchBookings(list, 'r')).toEqual([]));
  test('puts the newest booking first and stops at six', () => {
    const many = Array.from({ length: 9 }, (_, i) => b(String(i), { createdAt: `2026-12-0${i + 1}T00:00:00Z` }));
    const out = matchBookings(many, 'rahul');
    expect(out).toHaveLength(6);
    expect(out[0].id).toBe('8');
  });
});
