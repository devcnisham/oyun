import { hourlyRate, turfHours } from '@/modules/shared/lib/pricing';
import { addDays, parseHour, type IstNow } from '@/modules/shared/lib/time';
import type { Booking, PublicTurf, SlotBlock } from '@/modules/shared/database/types';

// A venue with several courts takes one booking per court each hour. A booking or block without a court
// (every online booking, for now) takes the whole venue, so a court is never sold twice.

export interface Court {
  id: string;
  name: string;
  sport?: string;
  pricePerHour: number;
}

// The courts of a venue that has more than one. A single pitch, or one that splits into halves, has none.
export function courtsOf(turf: PublicTurf): Court[] {
  if (turf.halfPitch) return [];
  const active = (turf.resources ?? []).filter((r) => r.active).sort((a, b) => a.sort - b.sort);
  if (active.length < 2) return [];
  return active.map((r) => ({ id: r.id, name: r.name, sport: r.sport, pricePerHour: r.pricePerHour ?? turf.pricePerHour }));
}

// What the desk can book in one hour: a court, a half, or (value '') the whole pitch
export interface Space {
  value: string;
  label: string;
  pricePerHour: number;
}

export function spacesOf(turf: PublicTurf): Space[] {
  if (turf.halfPitch) {
    const half = hourlyRate(turf, 'half');
    return [
      { value: '', label: 'Full pitch', pricePerHour: turf.pricePerHour },
      { value: 'A', label: turf.halfNames?.A || 'Half A', pricePerHour: half },
      { value: 'B', label: turf.halfNames?.B || 'Half B', pricePerHour: half },
    ];
  }
  return courtsOf(turf).map((c) => ({ value: c.id, label: c.name, pricePerHour: c.pricePerHour }));
}

// Where a booking or block is, in words. Removed courts keep their name for old bookings.
export function spaceName(turf: PublicTurf, item: Pick<Booking, 'courtId' | 'pitch'>): string {
  if (item.courtId) return turf.resources?.find((r) => r.id === item.courtId)?.name ?? 'Removed court';
  if (item.pitch === 'A' || item.pitch === 'B') return spacesOf(turf).find((s) => s.value === item.pitch)?.label ?? `Half ${item.pitch}`;
  return '';
}

export const hoursOf = (b: Pick<Booking, 'hour' | 'hours'>) => (b.hours && b.hours.length > 0 ? b.hours : [b.hour]);

// Two things at the same hour clash unless each is on its own, different court
export const sameCourt = (a: string | null | undefined, b: string | null | undefined) => !a || !b || a === b;

const TAKES_SLOT = new Set<Booking['status']>(['confirmed', 'checked_in', 'no_show']);

// Why an hour cannot be blocked: it is booked, or already blocked. Null when it is free.
export function slotConflict(
  db: { bookings: Booking[]; blocks: SlotBlock[] },
  slot: { turfId: string; date: string; hour: number; courtId?: string }
): 'booked' | 'blocked' | null {
  const { turfId, date, hour, courtId } = slot;
  if (db.bookings.some((b) => b.turfId === turfId && b.date === date && TAKES_SLOT.has(b.status) && hoursOf(b).includes(hour) && sameCourt(b.courtId, courtId))) return 'booked';
  if (db.blocks.some((b) => b.turfId === turfId && b.date === date && b.hour === hour && sameCourt(b.courtId, courtId))) return 'blocked';
  return null;
}

/* ---------- the playing day ---------- */

// Venues that close after midnight are still working on yesterday's bookings until they close
const closesAfterMidnight = (turf: PublicTurf) => parseHour(turf.closeTime) > 0 && parseHour(turf.closeTime) < parseHour(turf.openTime);

export function playingDay(turf: PublicTurf, now: Pick<IstNow, 'date' | 'hour'>): string {
  return closesAfterMidnight(turf) && now.hour < parseHour(turf.closeTime) ? addDays(now.date, -1) : now.date;
}

// Orders hours by when they are played, so 1 AM comes after 11 PM
export function playOrder(turf: PublicTurf, hour: number): number {
  return closesAfterMidnight(turf) && hour < parseHour(turf.openTime) ? hour + 24 : hour;
}

export const byPlayTime = (turf: PublicTurf) => (a: Booking, b: Booking) =>
  a.date.localeCompare(b.date) || playOrder(turf, a.hour) - playOrder(turf, b.hour) || (a.startMinute ?? 0) - (b.startMinute ?? 0);

// Opening hours from one hour up to another, in playing order: 10 PM to 2 AM is a valid evening
export function hoursBetween(turf: PublicTurf, from: number, until: number): number[] {
  const start = playOrder(turf, from);
  let end = playOrder(turf, until % 24);
  if (end <= start && until === 24) end = 24;
  // Until the closing hour itself, which is not an opening hour
  if (end <= start && closesAfterMidnight(turf) && until <= parseHour(turf.closeTime)) end = until + 24;
  return turfHours(turf).filter((h) => playOrder(turf, h) >= start && playOrder(turf, h) < end);
}
