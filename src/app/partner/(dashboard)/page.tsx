import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import Link from 'next/link';
import { Badge, inr } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { balanceDue, bookingRevenue, dayTally } from '@/modules/shared/lib/reports';
import { getDb } from '@/modules/shared/database/store';
import { addDays, formatHour, formatSlotRange, isSlotInPast, istNow, parseHour } from '@/modules/shared/lib/time';
import { turfHours } from '@/modules/shared/lib/pricing';
import { courtsOf, hoursOf, playingDay } from '@/modules/shared/lib/courts';
import { dayPlan, hoursLeft, todaysBookings, walkInSetup, whereText } from '@/modules/partner/database/day-plan';
import BannerOverview from '@/modules/shared/frontend/dash/BannerOverview';
import RollingNumber from '@/modules/shared/frontend/dash/RollingNumber';
import PayStatus from '@/modules/partner/frontend/PayStatus';
import BookingPreview from '@/modules/partner/frontend/BookingPreview';
import BlockSlotPopup from '@/modules/partner/frontend/BlockSlotPopup';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import styles from './PartnerDashboard.module.css';

export default async function PartnerDashboard() {
  const ctx = await requirePartner();
  const db = await getDb();
  const now = istNow();
  const monthPrefix = now.date.slice(0, 7);
  const bookings = db.bookings.filter((b) => b.turfId === ctx.turf.id);

  const operatingHours = turfHours(ctx.turf);
  const day = playingDay(ctx.turf, now);

  const thisMonth = bookings.filter((b) => b.date.startsWith(monthPrefix));
  const revenue = thisMonth.reduce((s, b) => s + bookingRevenue(b), 0);
  const today = todaysBookings(db, ctx.turf, now);
  const upcoming = bookings.filter((b) => b.status === 'confirmed' && b.date > day && b.date <= addDays(day, 7));
  const upcomingValue = upcoming.reduce((s, b) => s + b.pricing.total, 0);

  // The next player the desk should expect: still to arrive, and not over yet
  const openHour = parseHour(ctx.turf.openTime);
  const nextBooking = today.find((b) => b.status === 'confirmed' && !isSlotInPast(b.date, hoursOf(b).at(-1)!, now, openHour, true));

  // One tile per opening hour. Hours that went by empty would only push the sellable ones off screen.
  const plan = dayPlan(db, ctx.turf, now, inr);
  const freeHours = hoursLeft(plan);
  const stripHours = plan.filter((h) => h.state !== 'past');

  // What the ticket popup shows for a booking
  const preview = (b: (typeof today)[number]) => {
    // A no-show has paid only what was taken; nothing more is coming
    const due = balanceDue(b);
    const paid = b.status === 'no_show' ? bookingRevenue(b) : b.pricing.total - due;
    return {
      name: b.customerName,
      start: formatHour(b.hour),
      range: `${b.timeLabel || formatSlotRange(b.hour)}${whereText(ctx.turf, b)}`,
      code: b.code,
      phone: b.customerPhone,
      status: b.status.replace(/_/g, ' '),
      money: ctx.can('bookings') ? { total: inr(b.pricing.total), paid: inr(paid), due: due > 0 ? inr(due) : null } : undefined,
      checkInHref: b.status === 'confirmed' && ctx.can('checkin') ? `/partner/check-in?code=${b.code}` : undefined,
      invoiceHref: ctx.can('bookings') ? `/partner/invoices/${b.id}` : undefined,
    };
  };

  const tally = dayTally(today);
  const walkIn = walkInSetup(db, ctx.turf, now);

  return (
    <div className={styles.dashboard}>
      {/* 1. Command Bar / Hero Header */}
      <section className={styles.commandHero}>
        <div className={styles.heroLeft}>
          <div className={styles.greetingRow}>
            <h1 className={styles.hiddenTitle}>{ctx.turf.name} dashboard</h1>
          </div>
        </div>

        <div className={styles.heroActions}>
          {ctx.can('bookings') && (
            <WalkInPopup {...walkIn} className={`${styles.actionBtnPrimary} ${styles.btnRed}`}>
              <span>+</span> Walk-in Booking
            </WalkInPopup>
          )}
          {ctx.can('slots') && (
            <BlockSlotPopup
              className={`${styles.actionBtnSecondary} ${styles.btnAmber}`}
              today={day}
              courts={courtsOf(ctx.turf)}
              slots={operatingHours.map(hour => ({ hour, label: formatSlotRange(hour) }))}
            />
          )}
        </div>
        <BannerOverview />
      </section>

      {/* Today, hour by hour */}
      <section className={styles.dayStrip} aria-labelledby="day-strip-title">
        <div className={styles.dayHead}>
          <h2 id="day-strip-title">Today, hour by hour</h2>
          <p>{freeHours === 0 ? 'No free hours left today' : `${freeHours} ${freeHours === 1 ? 'hour' : 'hours'} still to sell`}</p>
        </div>
        <ul className={styles.dayHours}>
          {stripHours.map((h) => {
            const inner = <><strong>{formatHour(h.hour)}</strong><span>{h.label}</span>{h.tag && <em data-tone={h.tag.tone}>{h.tag.text}</em>}{h.online && <small>Online</small>}</>;
            return (
              <li key={h.hour} data-state={h.state} data-now={h.isNow || undefined}>
                {(h.state === 'free' || h.state === 'part') && ctx.can('bookings') ? <WalkInPopup {...walkIn} hour={h.hour} label={`${formatHour(h.hour)}, ${h.label}. Add a walk-in booking`}>{inner}</WalkInPopup> : <div>{inner}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 2. "Next Up" Operational Priority Card */}
      {nextBooking && (
        <section className={styles.nextUpCard} aria-label="Next upcoming booking">
          <BookingPreview className={styles.nextUpLeft} booking={preview(nextBooking)}>
            <div className={styles.nextUpBadge}>
              <span className={styles.nextUpBadgeLabel}>NEXT UP</span>
              <span className={styles.nextUpBadgeTime}>{formatHour(nextBooking.hour)}</span>
            </div>
            <div className={styles.nextUpDetails}>
              <div className={styles.nextUpPlayer}>
                <span>{nextBooking.customerName}</span>
                <span className={styles.nextUpCode}>{nextBooking.code}</span>
              </div>
              <div className={styles.nextUpSub}>
                {nextBooking.timeLabel}{whereText(ctx.turf, nextBooking)} • {nextBooking.customerPhone} • {nextBooking.source === 'walk_in' ? 'Walk-in' : 'Online Booking'}
              </div>
            </div>
          </BookingPreview>

          {ctx.can('checkin') && (
            <Link
              href={`/partner/check-in?code=${nextBooking.code}`}
              className={styles.nextUpAction}
            >
              <NavIcon name="camera" size={16} /> Check In Player Now
            </Link>
          )}
        </section>
      )}

      <section className={styles.kpiGrid} aria-label="Money at a glance">
        {ctx.can('payouts') && (
          <Link href="/partner/payouts" className={styles.kpiCard}>
            <span className={styles.kpiLabel}>This month</span>
            <div className={styles.kpiValue}><RollingNumber value={inr(revenue)} /></div>
            <div className={styles.kpiFooter}><span>{thisMonth.filter((b) => bookingRevenue(b) > 0).length} paid bookings</span></div>
          </Link>
        )}
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Next 7 days</span>
          <div className={styles.kpiValue}><RollingNumber value={String(upcoming.length)} /></div>
          <div className={styles.kpiFooter}><span>{upcoming.length === 1 ? 'booking' : 'bookings'}{ctx.can('payouts') ? ` worth ${inr(upcomingValue)}` : ''}</span></div>
        </div>
      </section>

      <section>
        {/* Right Column: Today's Full Schedule Feed */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Today&apos;s bookings</h2>
              <p className={styles.cardSubtitle}>
                {today.length} {today.length === 1 ? 'reservation' : 'reservations'}
              </p>
            </div>
            {ctx.can('checkin') && (
              <Link href="/partner/check-in" className={styles.actionBtnSecondary} style={{ padding: '6px 12px', fontSize: 13 }}>
                Check-in Desk
              </Link>
            )}
          </div>

          {today.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}><NavIcon name="bookings" size={32} /></span>
              <p className={styles.emptyText}>No bookings scheduled yet today.</p>
              <p style={{ fontSize: 13 }}>Slots are currently open for walk-in or online bookings.</p>
            </div>
          ) : (
            <div className={styles.scheduleList}>
              {today.map((b) => {
                const isNow = hoursOf(b).includes(now.hour);
                return (
                  <div
                    key={b.id}
                    className={`${styles.scheduleRow} ${isNow ? styles.scheduleRowNow : ''}`}
                    data-due={balanceDue(b) > 0}
                  >
                    <BookingPreview className={styles.scheduleLeft} booking={preview(b)}>
                      <span className={styles.slotTimePill}>
                        <strong>{formatHour(b.hour)}</strong>
                        <span>to {formatHour((hoursOf(b).at(-1)! + 1) % 24)}</span>
                      </span>
                      <div className={styles.scheduleInfo}>
                        <div className={styles.schedulePlayerName}>
                          <span>{b.customerName}</span>
                          {isNow && <span className={styles.slotNowTag}>LIVE NOW</span>}
                        </div>
                        <div className={styles.scheduleMeta}>
                          <b className={styles.channel} data-online={b.source === 'online'}>{b.source === 'walk_in' ? 'Walk-in' : 'Online'}</b> {b.code} • {b.customerPhone}{whereText(ctx.turf, b)}
                        </div>
                      </div>
                    </BookingPreview>

                    <div className={styles.scheduleRight}>
                      {/* "Confirmed" is the normal case, so only other states are spelled out */}
                      {b.status !== 'confirmed' && <Badge status={b.status} />}
                      <PayStatus booking={b} canMark={ctx.can('checkin')} />
                      {b.status === 'confirmed' && ctx.can('checkin') && (
                        <Link
                          href={`/partner/check-in?code=${b.code}`}
                          className={styles.actionBtnSecondary}
                          style={{ padding: '4px 10px', fontSize: 12 }}
                        >
                          Check in
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {ctx.can('bookings') && today.length > 0 && (
        <section className={styles.till} aria-labelledby="till-title">
          <h2 id="till-title">Today&apos;s till</h2>
          <dl>
            <div><dt>Cash at the desk</dt><dd>{inr(tally.cash)}</dd></div>
            <div><dt>UPI at the desk</dt><dd>{inr(tally.upi)}</dd></div>
            <div><dt>Balances collected</dt><dd>{inr(tally.desk)}</dd></div>
            <div><dt>Paid online</dt><dd>{inr(tally.online)}</dd></div>
            <div data-owed={tally.owed > 0}><dt>Still to collect</dt><dd>{inr(tally.owed)}</dd></div>
          </dl>
        </section>
      )}
    </div>
  );
}
