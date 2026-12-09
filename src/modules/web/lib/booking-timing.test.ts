import { describe, expect, it } from 'vitest';
import { bookingWindow, upcomingBookings } from './booking-timing';

describe('player booking timing', () => {
  it('keeps a legacy slot upcoming until it ends in India time', () => {
    const booking = { status: 'confirmed', ...bookingWindow({ date: '2026-12-05', hour: 18 }) };
    expect(upcomingBookings([booking], Date.parse('2026-12-05T18:59:59+05:30'))).toEqual([booking]);
    expect(upcomingBookings([booking], Date.parse('2026-12-05T19:00:00+05:30'))).toEqual([]);
  });

  it('uses every booked item, including fractional slots after midnight', () => {
    const booking = bookingWindow({
      date: '2026-12-05', hour: 23, items: [
        { id: 'a', hour: 23, startMinute: 30, durationMinutes: 30, timeLabel: '', price: 100 },
        { id: 'b', hour: 24, durationMinutes: 45, timeLabel: '', price: 100 },
      ],
    });
    expect(booking).toEqual({
      startsAt: Date.parse('2026-12-05T23:30:00+05:30'),
      endsAt: Date.parse('2026-12-06T00:45:00+05:30'),
    });
  });
});
