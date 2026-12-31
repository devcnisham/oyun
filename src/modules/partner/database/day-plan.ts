import { byPlayTime, hoursOf, playingDay, spaceName, spacesOf } from '@/modules/shared/lib/courts';
import { getSlots, turfHours } from '@/modules/shared/lib/pricing';
import { balanceDue } from '@/modules/shared/lib/reports';
import { addDays, type IstNow } from '@/modules/shared/lib/time';
import type { Booking, Database, PitchSide, Slot, Turf } from '@/modules/shared/database/types';

// Today at a venue, hour by hour. Home, Bookings and the title cards all read this one plan, so they always agree.

export interface DayHour {
  hour: number;
  state: 'booked' | 'part' | 'in' | 'blocked' | 'held' | 'past' | 'free';
  label: string;
  tag?: { text: string; tone: 'paid' | 'due' | 'missed' };
  bookings: Booking[];
  online: boolean;
  isNow: boolean;
}

export interface SpaceSlots {
  value: string;
  label: string;
  slots: Slot[];
}

// Free and taken hours of every court or half on one day (a single pitch is one unnamed space)
export function slotsBySpace(db: Database, turf: Turf, date: string, now: IstNow): SpaceSlots[] {
  const spaces = spacesOf(turf);
  if (spaces.length === 0) return [{ value: '', label: '', slots: getSlots(db, turf, date, now, null, true) }];
  return spaces.map(({ value, label }) => ({
    value,
    label,
    slots: turf.halfPitch
      ? getSlots(db, turf, date, now, null, true, value ? 'half' : 'full', (value || undefined) as PitchSide | undefined)
      : getSlots(db, turf, date, now, null, true, 'full', undefined, value),
  }));
}

const isLive = (b: Booking) => b.status !== 'cancelled' && b.status !== 'refunded';

export function todaysBookings(db: Database, turf: Turf, now: IstNow): Booking[] {
  const date = playingDay(turf, now);
  return db.bookings.filter((b) => b.turfId === turf.id && b.date === date && isLive(b)).sort(byPlayTime(turf));
}

function moneyTag(bookings: Booking[], rupees: (n: number) => string): DayHour['tag'] {
  const due = bookings.reduce((sum, b) => sum + balanceDue(b), 0);
  if (due > 0) return { text: `${rupees(due)} due`, tone: 'due' };
  if (bookings.every((b) => b.status === 'no_show')) return { text: 'No-show', tone: 'missed' };
  if (bookings.every((b) => b.status === 'checked_in')) return { text: 'In', tone: 'paid' };
  return { text: 'Paid', tone: 'paid' };
}

export function dayPlan(db: Database, turf: Turf, now: IstNow, rupees: (n: number) => string): DayHour[] {
  const today = todaysBookings(db, turf, now);
  // Halves are counted one by one; "Full pitch" is not a third place to play
  const spaces = slotsBySpace(db, turf, playingDay(turf, now), now).filter((s) => !turf.halfPitch || s.value !== '');

  return turfHours(turf).map((hour) => {
    const bookings = today.filter((b) => hoursOf(b).includes(hour));
    const here = spaces.map((s) => s.slots.find((slot) => slot.hour === hour)!);
    const free = here.filter((s) => s.available).length;
    const isNow = hour === now.hour;
    const base = { hour, bookings, isNow, online: bookings.some((b) => b.source === 'online') };

    if (bookings.length > 0) {
      const shared = bookings.length > 1 || free > 0;
      return {
        ...base,
        state: free > 0 ? 'part' : bookings.every((b) => b.status === 'checked_in') ? 'in' : 'booked',
        label: shared ? `${bookings.length} of ${spaces.length} booked` : bookings[0].customerName.split(' ')[0],
        tag: moneyTag(bookings, rupees),
      };
    }
    if (free > 0) return { ...base, state: 'free', label: free < spaces.length ? `${free} of ${spaces.length} free` : 'Free' };
    const reason = here[0].reason;
    return reason === 'past' ? { ...base, state: 'past', label: 'Passed' }
      : reason === 'held' ? { ...base, state: 'held', label: 'Being booked' }
      : { ...base, state: 'blocked', label: 'Blocked' };
  });
}

export const hoursLeft = (plan: DayHour[]) => plan.filter((h) => h.state === 'free' || h.state === 'part').length;

// What the walk-in form needs to know about the venue
export function walkInSetup(db: Database, turf: Turf, now: IstNow) {
  const today = playingDay(turf, now);
  return { turfId: turf.id, today, maxDate: addDays(today, 14), addOns: db.addOns.filter((a) => a.turfId === turf.id && a.active) };
}

export const whereText = (turf: Turf, b: Booking) => {
  const name = spaceName(turf, b);
  return name ? ` · ${name}` : '';
};
