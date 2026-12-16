import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import Link from 'next/link';
import { Badge, inr } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { balanceDue, bookingRevenue, dayTally } from '@/modules/shared/lib/reports';
import { getDb } from '@/modules/shared/database/store';
import { addDays, formatHour, formatSlotRange, istNow } from '@/modules/shared/lib/time';
import { halfNote, turfHours } from '@/modules/shared/lib/pricing';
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
  const isFacilityOpen = operatingHours.includes(now.hour);

  const thisMonth = bookings.filter((b) => b.date.startsWith(monthPrefix));
  const revenue = thisMonth.reduce((s, b) => s + bookingRevenue(b), 0);
  const today = bookings
    .filter((b) => b.date === now.date && b.status !== 'cancelled' && b.status !== 'refunded')
    .sort((a, b) => a.hour - b.hour);
  const upcoming = bookings.filter((b) => b.status === 'confirmed' && b.date > now.date && b.date <= addDays(now.date, 7));
  const upcomingRevenue = upcoming.reduce((s, b) => s + bookingRevenue(b), 0);
  
  const activeBlocks = db.blocks.filter((b) => b.turfId === ctx.turf.id && b.date >= now.date);

  // Next-Up Booking Spotlight: Next booking happening today at or after current hour
  const nextBooking = today.find((b) => b.hour >= now.hour && b.status === 'confirmed');

  // One tile per opening hour: who has it, or whether it is blocked, gone or still free to sell
  const blockedHours = new Set(activeBlocks.filter((b) => b.date === now.date).map((b) => b.hour));
  const dayPlan = operatingHours.map((hour) => {
    const booking = today.find((b) => b.hour === hour);
    const state = booking ? 'booked' : blockedHours.has(hour) ? 'blocked' : hour < now.hour ? 'past' : 'free';
    const due = booking ? balanceDue(booking) : undefined;
    return { hour, state, due, online: booking?.source === 'online', label: booking ? booking.customerName.split(' ')[0] : state === 'blocked' ? 'Blocked' : state === 'past' ? 'Passed' : 'Free' };
  });
  const freeHours = dayPlan.filter((h) => h.state === 'free').length;
  // Hours that went by empty would only push the sellable ones off screen
  const stripHours = dayPlan.filter((h) => h.state !== 'past');

  // What the ticket popup shows for a booking
  const preview = (b: (typeof today)[number]) => {
    const paid = b.pricing.total - balanceDue(b);
    return {
      name: b.customerName,
      start: formatHour(b.hour),
      range: formatSlotRange(b.hour),
      code: b.code,
      phone: b.customerPhone,
      status: b.status.replace(/_/g, ' '),
      money: ctx.can('bookings') ? { total: inr(b.pricing.total), paid: inr(paid), due: b.pricing.total > paid ? inr(b.pricing.total - paid) : null } : undefined,
      checkInHref: b.status === 'confirmed' && ctx.can('checkin') ? `/partner/check-in?code=${b.code}` : undefined,
      invoiceHref: ctx.can('bookings') ? `/partner/invoices/${b.id}` : undefined,
    };
  };

  const tally = dayTally(today);
  const walkIn = { turfId: ctx.turf.id, today: now.date, maxDate: addDays(now.date, 14), addOns: db.addOns.filter((a) => a.turfId === ctx.turf.id && a.active) };

  return (
    <div className={styles.dashboard}>
      {/* 1. Command Bar / Hero Header */}
      <section className={styles.commandHero}>
        <div className={styles.heroLeft}>
          <div className={styles.greetingRow}>
            {/* The greeting shows in the top bar */}
            <h1 className={styles.hiddenTitle}>{ctx.turf.name} dashboard</h1>
            {/* Now shown in the top bar; kept here, unseen, so the card stays the same height */}
            <div aria-hidden="true" style={{ visibility: 'hidden' }} className={`${styles.facilityStatusPill} ${isFacilityOpen ? styles.facilityOpen : styles.facilityClosed}`}>
              {isFacilityOpen && <span className={styles.pulseDot} aria-hidden="true" />}
              <span>{isFacilityOpen ? 'Facility Open · Taking Bookings' : 'Facility Closed for the day'}</span>
            </div>
          </div>
          {/* The venue's name moved to the top bar; this keeps the card the same height */}
          <p className={styles.heroSubtitle} aria-hidden="true">&nbsp;</p>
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
              today={now.date}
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
            const inner = <><strong>{formatHour(h.hour)}</strong><span>{h.label}</span>{h.due !== undefined && <em data-paid={h.due === 0}>{h.due === 0 ? 'Paid' : `${inr(h.due)} due`}</em>}{h.online && <small>Online</small>}</>;
            return (
              <li key={h.hour} data-state={h.state} data-now={h.hour === now.hour || undefined}>
                {h.state === 'free' && ctx.can('bookings') ? <WalkInPopup {...walkIn} hour={h.hour} label={`${formatHour(h.hour)} is free, add a walk-in booking`}>{inner}</WalkInPopup> : <div>{inner}</div>}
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
                {nextBooking.timeLabel}{halfNote(nextBooking.pitch, ctx.turf.halfNames)} • {nextBooking.customerPhone} • {nextBooking.source === 'walk_in' ? 'Walk-in' : 'Online Booking'}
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
          <div className={styles.kpiFooter}><span>{upcoming.length === 1 ? 'booking' : 'bookings'}{ctx.can('payouts') ? ` worth ${inr(upcomingRevenue)}` : ''}</span></div>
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
                const isNow = b.hour === now.hour;
                return (
                  <div
                    key={b.id}
                    className={`${styles.scheduleRow} ${isNow ? styles.scheduleRowNow : ''}`}
                    data-due={balanceDue(b) > 0}
                  >
                    <BookingPreview className={styles.scheduleLeft} booking={preview(b)}>
                      <span className={styles.slotTimePill}>
                        <strong>{formatHour(b.hour)}</strong>
                        <span>to {formatHour((b.hour + 1) % 24)}</span>
                      </span>
                      <div className={styles.scheduleInfo}>
                        <div className={styles.schedulePlayerName}>
                          <span>{b.customerName}</span>
                          {isNow && <span className={styles.slotNowTag}>LIVE NOW</span>}
                        </div>
                        <div className={styles.scheduleMeta}>
                          <b className={styles.channel} data-online={b.source === 'online'}>{b.source === 'walk_in' ? 'Walk-in' : 'Online'}</b> {b.code} • {b.customerPhone}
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
