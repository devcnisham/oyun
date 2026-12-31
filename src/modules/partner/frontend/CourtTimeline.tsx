import Link from 'next/link';
import { inr } from '@/modules/shared/frontend/dash/ui';
import type { PartnerContext } from '@/modules/shared/backend/partner-auth';
import { getDb } from '@/modules/shared/database/store';
import { formatHour, istNow } from '@/modules/shared/lib/time';
import { dayPlan, hoursLeft, todaysBookings, walkInSetup } from '@/modules/partner/database/day-plan';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import styles from '@/app/partner/(dashboard)/PartnerDashboard.module.css';

// Today's timeline: one tile per opening hour with its bookings, block or free courts
export default async function CourtTimeline({ ctx, flat }: { ctx: PartnerContext; flat?: boolean }) {
  const db = await getDb();
  const now = istNow();
  const plan = dayPlan(db, ctx.turf, now, inr);
  const today = todaysBookings(db, ctx.turf, now);
  const walkIn = walkInSetup(db, ctx.turf, now);

  return (
    <section className={`${styles.timelineSection} ${flat ? styles.timelineFlat : ''}`} aria-label="Today's court timeline">
      <div className={styles.tlHead}>
        <h2 className={styles.sectionTitle}>Today, hour by hour</h2>
        <p>
          <span>{today.length} booked</span>
          <span>{today.filter((b) => b.status === 'checked_in').length} checked in</span>
          <span>{hoursLeft(plan)} free</span>
        </p>
      </div>

      <ol className={styles.tlTrack}>
        {/* Hours that went by empty are left out, so the strip starts where the day is */}
        {plan.filter((h) => h.state !== 'past').map((h) => {
          const canBook = (h.state === 'free' || h.state === 'part') && ctx.can('bookings');
          const only = h.bookings.length === 1 ? h.bookings[0] : null;
          const inner = (
            <>
              <strong>{formatHour(h.hour)}</strong>
              <span>{h.label}</span>
              {h.tag && <em data-tone={h.tag.tone}>{h.tag.text}</em>}
              {canBook && <i aria-hidden="true">+</i>}
            </>
          );
          return (
            <li key={h.hour} data-state={h.state} data-now={h.isNow || undefined}>
              {canBook ? (
                <WalkInPopup {...walkIn} hour={h.hour} label={`Book ${formatHour(h.hour)}, ${h.label}`}>{inner}</WalkInPopup>
              ) : only?.status === 'confirmed' && ctx.can('checkin') ? (
                <Link href={`/partner/check-in?code=${only.code}`} aria-label={`Check in ${only.customerName}, ${formatHour(h.hour)}`}>{inner}</Link>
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
