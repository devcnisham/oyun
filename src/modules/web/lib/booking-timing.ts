import type { Booking } from '@/modules/shared/database/types';

export function bookingWindow(booking: Pick<Booking, 'date' | 'hour' | 'hours' | 'items' | 'startMinute' | 'durationMinutes'>) {
  const midnight = Date.parse(`${booking.date}T00:00:00+05:30`);
  const slots = booking.items?.length ? booking.items : (booking.hours?.length ? booking.hours : [booking.hour]).map(hour => ({
    hour,
    startMinute: booking.startMinute,
    durationMinutes: booking.durationMinutes,
  }));
  const starts = slots.map(slot => slot.hour * 60 + (slot.startMinute ?? 0));
  const ends = slots.map((slot, index) => starts[index] + (slot.durationMinutes ?? 60));
  return { startsAt: midnight + Math.min(...starts) * 60_000, endsAt: midnight + Math.max(...ends) * 60_000 };
}

export function upcomingBookings<T extends { status: string; startsAt: number; endsAt: number }>(bookings: T[], now: number) {
  return bookings.filter(booking => booking.status === 'confirmed' && booking.endsAt > now)
    .sort((a, b) => a.startsAt - b.startsAt);
}
