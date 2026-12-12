import type { Booking } from '@/modules/shared/database/types';

// Bookings that match what was typed in the top bar: name, phone or code. Newest first, six at most.
export function matchBookings(bookings: Booking[], query: string): Booking[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return bookings
    .filter((b) => b.customerName.toLowerCase().includes(q) || b.customerPhone.includes(q) || b.code.toLowerCase().includes(q))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
}
