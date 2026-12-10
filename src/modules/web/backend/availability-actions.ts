'use server';

import { getSlots } from '@/modules/shared/lib/pricing';
import { getDb } from '@/modules/shared/database/store';
import { isV2SlotsActive, v2GetSlotsForDate } from '@/modules/shared/database/v2-slots';
import { BOOKING_DAYS, addDays, isValidDate, istNow } from '@/modules/shared/lib/time';

export async function getOpenHours(date: string): Promise<Record<string, { hours: number[]; starts: { hour: number; minute: number }[] }>> {
  const now = istNow();
  if (!isValidDate(date) || date < now.date || date > addDays(now.date, BOOKING_DAYS - 1)) return {};
  const db = await getDb();
  const turfs = db.turfs.filter(turf => turf.status === 'active');
  const useV2 = isV2SlotsActive();
  const out: Awaited<ReturnType<typeof getOpenHours>> = {};
  for (let offset = 0; offset < turfs.length; offset += 8) {
    await Promise.all(turfs.slice(offset, offset + 8).map(async turf => {
      const slots = useV2 ? await v2GetSlotsForDate(turf.id, date, 'full') : getSlots(db, turf, date, now);
      if (!slots) return;
      const starts = slots.filter(slot => slot.available).map(slot => ({ hour: slot.hour, minute: slot.minute ?? 0 }));
      out[turf.id] = { hours: starts.map(slot => slot.hour), starts };
    }));
  }
  return out;
}
