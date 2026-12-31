import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { Badge, Empty, PageHeader, Stat, dash, inr, tableScroll } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { checkInBooking, markNoShow, markPlayed } from '@/modules/partner/backend/partner-actions';
import { getDb } from '@/modules/shared/database/store';
import { addDays, formatDate, formatDateTime, formatSlotRange, isSlotInPast, istNow, parseHour } from '@/modules/shared/lib/time';
import MissedCheckIns from '@/modules/partner/frontend/check-in/MissedCheckIns';
import CheckInDesk from '@/modules/partner/frontend/check-in/CheckInDesk';
import { byPlayTime, hoursOf, playingDay } from '@/modules/shared/lib/courts';
import { todaysBookings, whereText } from '@/modules/partner/database/day-plan';
import { balanceDue } from '@/modules/shared/lib/reports';
import PayStatus from '@/modules/partner/frontend/PayStatus';

export default async function CheckInPage({ searchParams }: { searchParams?: Promise<{ code?: string }> }) {
  const ctx = await requirePartner('checkin');
  const params = await searchParams;
  const initialCode = params?.code ? String(params.code).trim().toUpperCase() : '';
  const db = await getDb();
  const now = istNow();
  const turfBookings = db.bookings.filter((b) => b.turfId === ctx.turf.id);
  const openHour = parseHour(ctx.turf.openTime);

  const day = playingDay(ctx.turf, now);
  const today = todaysBookings(db, ctx.turf, now);
  // Confirmed bookings whose slot already started and nobody checked in
  const pendingNoShows = turfBookings
    .filter((b) => b.status === 'confirmed' && isSlotInPast(b.date, b.hour, now, openHour, false, b.startMinute, b.durationMinutes))
    .sort((a, b) => byPlayTime(ctx.turf)(b, a));
  // Over, and recent enough to remember whether they came
  const canSayPlayed = (b: (typeof turfBookings)[number]) => b.date >= addDays(now.date, -7) && isSlotInPast(b.date, hoursOf(b).at(-1)!, now, openHour, true, b.startMinute);
  const last30 = turfBookings.filter((b) => b.date >= addDays(day, -30) && b.date < day);
  const noShows30 = last30.filter((b) => b.status === 'no_show');
  const attended30 = last30.filter((b) => b.status === 'checked_in').length;

  // Players who skipped more than once recently
  const repeat = Object.values(
    noShows30.reduce<Record<string, { name: string; phone: string; count: number }>>((acc, b) => {
      acc[b.customerPhone] ??= { name: b.customerName, phone: b.customerPhone, count: 0 };
      acc[b.customerPhone].count++;
      return acc;
    }, {})
  ).filter((p) => p.count > 1).sort((a, b) => b.count - a.count);

  return (
    <div className={dash.page}>
      <PageHeader title="Check-in desk" desc="Scan the player's QR code or type their booking code at the gate." />

      <div className={dash.card}>
        <CheckInDesk initialCode={initialCode} />
      </div>

      <div className={dash.stats}>
        <Stat label="Today's bookings" value={today.length} />
        <Stat label="Checked in today" value={today.filter((b) => b.status === 'checked_in').length} />
        <Stat label="No-shows (30 days)" value={noShows30.length} hint={`${attended30 + noShows30.length ? Math.round((noShows30.length / (attended30 + noShows30.length)) * 100) : 0}% of bookings`} />
      </div>

      <div className={dash.card}>
        <div className={dash.cardHeader}><h2 className={dash.cardTitle}>Today — {formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2></div>
        {today.length === 0 ? (
          <Empty title="No bookings today">Players with a booking for today will show up here to check in.</Empty>
        ) : (
          <div {...tableScroll}>
            <table className={`${dash.table} ${dash.stack}`}>
              <thead><tr><th>Slot</th><th>Player</th><th>Code</th><th>Status</th><th>Payment</th><th></th></tr></thead>
              <tbody>
                {today.map((b) => {
                  const started = isSlotInPast(b.date, b.hour, now, openHour, false, b.startMinute, b.durationMinutes);
                  return (
                    <tr key={b.id}>
                      <td data-label="Slot" className={dash.strong}>{b.timeLabel || formatSlotRange(b.hour, b.durationMinutes, b.startMinute)}{whereText(ctx.turf, b)}</td>
                      <td data-label="Player"><div>{b.customerName}<div className={dash.muted}>{b.customerPhone}</div></div></td>
                      <td data-label="Code" className={dash.muted} style={{ whiteSpace: 'nowrap' }}>{b.code}</td>
                      <td data-label="Status">
                        <Badge status={b.status} />
                        {b.checkedInAt && <div className={dash.muted}>{formatDateTime(b.checkedInAt)}</div>}
                      </td>
                      <td data-label="Payment"><PayStatus booking={b} canMark={true} /></td>
                      <td data-label="">
                        {b.status === 'confirmed' && (
                          <div className={dash.inline}>
                            <ActionForm action={checkInBooking} inline>
                              <input type="hidden" name="bookingId" value={b.id} />
                              {balanceDue(b) > 0 && (
                                <label className={dash.muted}>
                                  <input type="checkbox" name="cashCollected" value="true" required /> Collected {inr(balanceDue(b))}
                                </label>
                              )}
                              <button className={`${dash.btn} ${dash.btnSm}`}>Check in</button>
                            </ActionForm>
                            {started && (
                              <ActionForm action={markNoShow} inline>
                                <input type="hidden" name="bookingId" value={b.id} />
                                <button className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>No-show</button>
                              </ActionForm>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={dash.grid2}>
        <div className={dash.card}>
          <div className={dash.cardHeader}>
            <div>
              <h2 className={dash.cardTitle}>Missed check-ins</h2>
              <p className={dash.cardDesc}>Nobody checked these players in. Did they play, or not turn up?</p>
            </div>
          </div>
          {pendingNoShows.length === 0 ? (
            <p className={dash.empty}>All caught up.</p>
          ) : (
            <MissedCheckIns>
              {pendingNoShows.map((b) => (
                <div key={b.id} className={dash.listItem}>
                  <div>
                    <div className={dash.strong}>{b.customerName}</div>
                    <div className={dash.muted}>{formatDate(b.date)} · {b.timeLabel}{whereText(ctx.turf, b)}</div>
                  </div>
                  <div className={dash.inline}>
                    {canSayPlayed(b) && (
                      <ActionForm action={markPlayed} inline confirm={balanceDue(b) > 0 ? `Did ${b.customerName} play and pay the ${inr(balanceDue(b))} still due?` : undefined}>
                        <input type="hidden" name="bookingId" value={b.id} />
                        <button className={`${dash.btn} ${dash.btnSm}`}>{balanceDue(b) > 0 ? `Played, paid ${inr(balanceDue(b))}` : 'Played'}</button>
                      </ActionForm>
                    )}
                    <ActionForm action={markNoShow} inline>
                      <input type="hidden" name="bookingId" value={b.id} />
                      <button className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>No-show</button>
                    </ActionForm>
                  </div>
                </div>
              ))}
            </MissedCheckIns>
          )}
        </div>

        <div className={dash.card}>
          <div className={dash.cardHeader}>
            <div>
              <h2 className={dash.cardTitle}>Repeat no-shows (30 days)</h2>
              <p className={dash.cardDesc}>Consider asking these players for full payment upfront.</p>
            </div>
          </div>
          {repeat.length === 0 ? (
            <p className={dash.empty}>No repeat no-shows.</p>
          ) : (
            <div className={dash.list}>
              {repeat.map((p) => (
                <div key={p.phone} className={dash.listItem}>
                  <div>
                    <div className={dash.strong}>{p.name}</div>
                    <div className={dash.muted}>{p.phone}</div>
                  </div>
                  <Badge status="no_show" label={`${p.count} no-shows`} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
