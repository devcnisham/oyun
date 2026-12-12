import Link from 'next/link';
import { balanceDue } from '@/modules/shared/lib/reports';
import { inr } from '@/modules/shared/frontend/dash/ui';
import type { PartnerContext } from '@/modules/shared/backend/partner-auth';
import { turfHours } from '@/modules/shared/lib/pricing';
import { getDb } from '@/modules/shared/database/store';
import { addDays, formatHour, istNow } from '@/modules/shared/lib/time';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import styles from '@/app/partner/(dashboard)/PartnerDashboard.module.css';

// Today's court timeline: one tile per open hour with its booking, block or availability
export default async function CourtTimeline({ ctx, flat }: { ctx: PartnerContext; flat?: boolean }) {
  const db = await getDb();
  const now = istNow();
  const addOns = db.addOns.filter((a) => a.turfId === ctx.turf.id && a.active);
  const operatingHours = turfHours(ctx.turf);
  const today = db.bookings
    .filter((b) => b.turfId === ctx.turf.id && b.date === now.date && b.status !== 'cancelled' && b.status !== 'refunded')
    .sort((a, b) => a.hour - b.hour);
  const activeBlocks = db.blocks
    .filter((b) => b.turfId === ctx.turf.id && b.date >= now.date)
    .sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);

  const booked = today.length;
  const checkedIn = today.filter((b) => b.status === 'checked_in').length;
  const free = operatingHours.filter((h) => h >= now.hour && !today.some((b) => b.hour === h) && !activeBlocks.some((bl) => bl.date === now.date && bl.hour === h)).length;

  return (
    <section className={`${styles.timelineSection} ${flat ? styles.timelineFlat : ''}`} aria-label="Today's court timeline">
      <div className={styles.tlHead}>
        <h2 className={styles.sectionTitle}>Today, hour by hour</h2>
        <p>
          <span>{booked} booked</span>
          <span>{checkedIn} checked in</span>
          <span>{free} free</span>
        </p>
      </div>

      <ol className={styles.tlTrack}>
        {operatingHours.map((h) => {
          const booking = today.find((b) => b.hour === h);
          const block = activeBlocks.find((bl) => bl.date === now.date && bl.hour === h);
          const state = booking ? (booking.status === 'checked_in' ? 'in' : 'booked') : block ? 'blocked' : h < now.hour ? 'past' : 'free';
          const due = booking ? balanceDue(booking) : 0;
          const inner = (
            <>
              <strong>{formatHour(h)}</strong>
              <span>{booking ? booking.customerName.split(' ')[0] : block ? 'Blocked' : state === 'past' ? 'Passed' : 'Free'}</span>
              {booking && <em data-due={due > 0}>{booking.status === 'checked_in' ? 'In' : due > 0 ? `${inr(due)} due` : 'Paid'}</em>}
              {state === 'free' && ctx.can('bookings') && <i aria-hidden="true">+</i>}
            </>
          );
          return (
            <li key={h} data-state={state} data-now={h === now.hour || undefined} title={block?.reason}>
              {state === 'free' && ctx.can('bookings') ? (
                <WalkInPopup turfId={ctx.turf.id} today={now.date} maxDate={addDays(now.date, 14)} addOns={addOns} hour={h} label={`Book ${formatHour(h)}`}>
                  {inner}
                </WalkInPopup>
              ) : booking && booking.status === 'confirmed' && ctx.can('checkin') ? (
                <Link href={`/partner/check-in?code=${booking.code}`} aria-label={`Check in ${booking.customerName}, ${formatHour(h)}`}>{inner}</Link>
              ) : (
                <div>{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
