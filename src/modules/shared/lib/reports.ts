import { commissionFor } from '@/modules/shared/lib/pricing';
import { addDays, weekStart } from '@/modules/shared/lib/time';
import type { Booking, Database, PayoutRecord, Turf } from '@/modules/shared/database/types';

// Money the turf actually earns from a booking
export function bookingRevenue(b: Booking) {
  if (b.status === 'cancelled' || b.status === 'refunded') return 0;
  if (b.status === 'checked_in') return b.pricing.total; // balance collected at the venue
  if (b.status === 'no_show') return b.amountPaid + deskBalance(b); // whatever was already paid is kept
  return b.amountPaid + deskBalance(b); // confirmed: paid so far, plus what the desk has already taken
}

// Money taken at the desk on top of amountPaid. A pay-at-venue booking already has it in amountPaid.
function deskBalance(b: Booking) {
  return b.paymentMode === 'venue' ? 0 : b.cashCollected?.amount ?? 0;
}

// What the desk still has to take from the player. Checking in settles a booking. For a walk-in or
// pay-at-venue booking money taken is added to amountPaid; for an online part payment it is only noted in
// cashCollected, so that it is never mistaken for money OYUN collected.
export function balanceDue(b: Booking) {
  if (b.status !== 'confirmed') return 0;
  return Math.max(0, b.pricing.total - b.amountPaid - deskBalance(b));
}

// Part of the revenue collected online by OYUN (walk-ins are paid to the turf directly)
export function onlineCollected(b: Booking) {
  if (b.source !== 'online' || b.paymentMode === 'venue' || b.status === 'cancelled' || b.status === 'refunded') return 0;
  return b.amountPaid;
}

// The till for one day: where the money came from, and what is still to collect
export function dayTally(bookings: Booking[]) {
  const live = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'refunded');
  const walkIn = (mode: string) => live.filter((b) => b.source === 'walk_in' && b.paymentMode === mode).reduce((sum, b) => sum + b.amountPaid, 0);
  return {
    cash: walkIn('cash'),
    upi: walkIn('upi'),
    desk: live.reduce((sum, b) => sum + (b.cashCollected?.amount ?? 0), 0), // balances taken at the desk
    online: live.reduce((sum, b) => sum + onlineCollected(b), 0),
    owed: live.reduce((sum, b) => sum + balanceDue(b), 0),
  };
}

export interface PayoutWeek {
  weekStart: string;
  weekEnd: string;
  bookings: number;
  gross: number;
  online: number;
  commission: number;
  commissionGst: number;
  payout: number;
  // 'paid' only when a payout record says so; a date passing is not proof that money moved
  status: 'in_progress' | 'nothing_due' | 'scheduled' | 'awaiting' | 'paid' | 'on_hold';
  paidOut: number;
  payoutDate: string;
  utr: string | null; // bank reference, once paid
}

function weekStatus(records: PayoutRecord[], owed: number, current: boolean, due: boolean): PayoutWeek['status'] {
  if (records.length > 0 && records.every((r) => r.status === 'paid')) return 'paid';
  if (records.some((r) => r.status === 'on_hold' || r.status === 'failed')) return 'on_hold';
  if (current) return 'in_progress';
  if (owed <= 0) return 'nothing_due';
  return due ? 'awaiting' : 'scheduled';
}

// Weekly settlements: Monday–Sunday, paid out the following Wednesday
export function payoutWeeks(db: Database, turf: Turf, today: string, weeks = 6): PayoutWeek[] {
  const rate = commissionFor(db, turf);
  const gstRate = db.settings.gstPercent;
  const currentWeek = weekStart(today);
  const result: PayoutWeek[] = [];

  for (let i = 0; i < weeks; i++) {
    const start = addDays(currentWeek, -7 * i);
    const end = addDays(start, 6);
    const list = db.bookings.filter((b) => b.turfId === turf.id && b.date >= start && b.date <= end);
    const gross = list.reduce((s, b) => s + bookingRevenue(b), 0);
    const online = list.reduce((s, b) => s + onlineCollected(b), 0);
    const commission = Math.round((online * rate) / 100);
    const commissionGst = Math.round((commission * gstRate) / 100);
    const payoutDate = addDays(end, 3);
    const payout = online - commission - commissionGst;
    const records = (db.payouts ?? []).filter((r) => r.turfId === turf.id && r.periodStart >= start && r.periodStart <= end);
    result.push({
      weekStart: start,
      weekEnd: end,
      bookings: list.filter((b) => bookingRevenue(b) > 0).length,
      gross,
      online,
      commission,
      commissionGst,
      payout,
      status: weekStatus(records, payout, i === 0, today >= payoutDate),
      paidOut: records.filter((r) => r.status === 'paid').reduce((s, r) => s + r.net, 0),
      payoutDate,
      utr: records.find((r) => r.utr)?.utr ?? null,
    });
  }
  return result;
}
