import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import Link from 'next/link';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { PageHeader, dash } from '@/modules/shared/frontend/dash/ui';
import DateJump from '@/modules/partner/frontend/slots/DateJump';
import styles from './slots.module.css';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { blockRange, blockSlot, unblockSlot } from '@/modules/partner/backend/partner-actions';
import { slotsBySpace, walkInSetup, whereText } from '@/modules/partner/database/day-plan';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import { courtsOf, hoursOf, playingDay, sameCourt } from '@/modules/shared/lib/courts';
import { turfHours } from '@/modules/shared/lib/pricing';
import type { Booking, SlotBlock } from '@/modules/shared/database/types';
import { getDb } from '@/modules/shared/database/store';
import { addDays, dayOfWeek, formatDate, formatHour, isValidDate, istNow } from '@/modules/shared/lib/time';

export default async function SlotsPage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; court?: string }> }) {
  const ctx = await requirePartner('slots');
  const { date: rawDate, view: rawView, court: rawCourt } = await searchParams;
  const view: 'day' | 'week' | 'month' = rawView === 'week' || rawView === 'month' ? rawView : 'day';
  const db = await getDb();
  const now = istNow();
  const today = playingDay(ctx.turf, now);
  const date = rawDate && isValidDate(rawDate) ? rawDate : today;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  // All courts together, or one of them. Halves of a split pitch are counted but not picked here.
  const courts = courtsOf(ctx.turf);
  const court = courts.find((c) => c.id === rawCourt);

  interface Cell { hour: number; label: string; status: 'free' | 'booked' | 'blocked' | 'held' | 'past'; free: number; spaces: number; price: number; samePrice: boolean; tags: string[]; bookings: Booking[]; blocks: SlotBlock[] }
  const cellsFor = (d: string): Cell[] => {
    const spaces = slotsBySpace(db, ctx.turf, d, now).filter((s) => (court ? s.value === court.id : !ctx.turf.halfPitch || s.value !== ''));
    // A split pitch is priced here as the full pitch
    const priced = ctx.turf.halfPitch ? slotsBySpace(db, ctx.turf, d, now)[0] : spaces[0];
    const dayBookings = db.bookings.filter((b) => b.turfId === ctx.turf.id && b.date === d && ['confirmed', 'checked_in', 'no_show'].includes(b.status) && sameCourt(b.courtId, court?.id));
    const dayBlocks = db.blocks.filter((b) => b.turfId === ctx.turf.id && b.date === d && sameCourt(b.courtId, court?.id));
    return priced.slots.map((slot, i) => {
      const here = spaces.map((s) => s.slots[i]);
      const free = here.filter((s) => s.available).length;
      const bookings = dayBookings.filter((b) => hoursOf(b).includes(slot.hour));
      const blocks = dayBlocks.filter((b) => b.hour === slot.hour);
      const lowest = Math.min(...here.map((s) => s.price));
      const status: Cell['status'] = free > 0 ? 'free' : slot.reason === 'past' ? 'past' : bookings.length > 0 ? 'booked' : blocks.length > 0 ? 'blocked' : 'held';
      return { hour: slot.hour, label: slot.label, status, free, spaces: spaces.length, price: ctx.turf.halfPitch ? slot.price : lowest, samePrice: ctx.turf.halfPitch || here.every((s) => s.price === lowest), tags: slot.tags, bookings, blocks };
    });
  };
  const cells = cellsFor(date);
  const walkIn = walkInSetup(db, ctx.turf, now);
  const statusText = (c: Cell) => (c.status === 'free' && c.free < c.spaces ? `${c.free} of ${c.spaces} free` : { free: 'Open', booked: 'Booked', blocked: 'Blocked', held: 'Being booked', past: 'Over' }[c.status]);
  const where = (item: Booking | SlotBlock) => (court ? '' : whereText(ctx.turf, item as Booking));
  const monday = (d: string) => addDays(d, -((dayOfWeek(d) + 6) % 7));
  const shiftMonth = (d: string, delta: number) => {
    const [y, m] = d.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-01`;
  };
  const step = (dir: 1 | -1) => (view === 'month' ? shiftMonth(date, dir) : addDays(date, dir * (view === 'week' ? 7 : 1)));
  const href = (d: string, v: string = view, c = court?.id ?? '') => `/partner/slots?view=${v}&date=${d}${c ? `&court=${encodeURIComponent(c)}` : ''}`;

  const weekDays = view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(monday(date), i)) : [];
  const weekData = weekDays.map((d) => cellsFor(d));
  const weekHours = Array.from(new Map(weekData.flat().map((c) => [c.hour, c.label])).entries());

  const monthStart = `${date.slice(0, 8)}01`;
  const monthEnd = shiftMonth(date, 1);
  const monthDays: string[] = [];
  if (view === 'month') for (let d = monthStart; d < monthEnd; d = addDays(d, 1)) monthDays.push(d);
  const monthLead = view === 'month' ? (dayOfWeek(monthStart) + 6) % 7 : 0;
  const heading =
    view === 'month' ? formatDate(date, { month: 'long', year: 'numeric' })
    : view === 'week' ? `${formatDate(weekDays[0] ?? date)} – ${formatDate(weekDays[6] ?? date)}`
    : formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className={dash.page}>
      <PageHeader title="Manage slots" desc="Add a booking or block an hour. Blocked hours cannot be booked online." />

      <div className={dash.card}>
        <div className={styles.datePanel}>
          <div className={styles.toolbar}>
            <div className={styles.segment} aria-label="Calendar view">
              {(['day', 'week', 'month'] as const).map((v) => (
                <Link key={v} href={href(date, v)} aria-current={view === v ? 'page' : undefined} className={`${styles.segBtn} ${view === v ? styles.segActive : ''}`}>
                  {v === 'day' ? 'Day' : v === 'week' ? 'Week' : 'Month'}
                </Link>
              ))}
            </div>
            <div className={styles.dateRow}>
              <Link href={href(step(-1))} className={styles.stepBtn} aria-label={`Previous ${view}`}>‹</Link>
              <DateJump date={date} view={view} className={styles.dateInput} />
              <Link href={href(step(1))} className={styles.stepBtn} aria-label={`Next ${view}`}>›</Link>
              <Link href={href(today)} className={styles.todayBtn}>Today</Link>
            </div>
          </div>
          {view === 'day' && (
            <div className={styles.tiles} role="list" aria-label="Pick a day">
              {days.map((d, i) => (
                <Link key={d} href={href(d, 'day')} role="listitem" className={`${styles.tile} ${d === date ? styles.tileActive : ''}`}>
                  <span className={styles.tileDow}>{i === 0 ? 'Today' : formatDate(d, { weekday: 'short' })}</span>
                  <span className={styles.tileNum}>{Number(d.slice(8))}</span>
                  <span className={styles.tileMon}>{formatDate(d, { month: 'short' })}</span>
                </Link>
              ))}
            </div>
          )}
          {courts.length > 0 && (
            <nav className={styles.courts} aria-label="Court">
              <Link href={`/partner/slots?view=${view}&date=${date}`} scroll={false} aria-current={!court ? 'page' : undefined}>All courts</Link>
              {courts.map((c) => <Link key={c.id} href={`/partner/slots?view=${view}&date=${date}&court=${encodeURIComponent(c.id)}`} scroll={false} aria-current={court?.id === c.id ? 'page' : undefined}>{c.name}</Link>)}
            </nav>
          )}
        </div>
      </div>

      <details className={`${dash.card} ${styles.bulk}`}>
        <summary className={styles.bulkSummary}>
          <span>
            <strong>Bulk block</strong>
            <small>Block a date range, a time window, or the same days every week (maintenance, coaching, events).</small>
          </span>
          <span className={styles.bulkChevron} aria-hidden>▾</span>
        </summary>
        <ActionForm action={blockRange}>
          <div className={styles.bulkGrid}>
            <label>
              <span>From date</span>
              <input type="date" name="from" required min={today} defaultValue={date} className={dash.input} />
            </label>
            <label>
              <span>To date</span>
              <input type="date" name="to" required min={today} defaultValue={date} className={dash.input} />
            </label>
            <label>
              <span>From time</span>
              <select name="hourFrom" defaultValue={turfHours(ctx.turf)[0]} className={dash.input}>
                {turfHours(ctx.turf).map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
              </select>
            </label>
            <label>
              <span>Until</span>
              <select name="hourTo" defaultValue={(turfHours(ctx.turf).at(-1) ?? 22) + 1} className={dash.input}>
                {turfHours(ctx.turf).map((h) => <option key={h} value={h + 1}>{formatHour(h + 1)}</option>)}
              </select>
            </label>
            {courts.length > 0 && (
              <label>
                <span>Where</span>
                <select name="courtId" key={court?.id ?? 'all'} defaultValue={court?.id ?? ''} className={dash.input}>
                  <option value="">Whole venue</option>
                  {courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <fieldset className={styles.weekdays}>
            <legend>Only on these days (leave empty for every day)</legend>
            {[['Mon', 1], ['Tue', 2], ['Wed', 3], ['Thu', 4], ['Fri', 5], ['Sat', 6], ['Sun', 0]].map(([n, v]) => (
              <label key={n} className={styles.dayPick}>
                <input type="checkbox" name="weekday" value={v} />
                <span>{n}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.bulkFoot}>
            <input name="reason" required maxLength={120} placeholder="Reason (e.g. coaching batch, tournament)" list="block-reasons" aria-label="Reason" className={dash.input} />
            <button className={`${dash.btn}`}>Block slots</button>
          </div>
        </ActionForm>
      </details>

      <datalist id="block-reasons">
        <option value="Phone / offline booking" />
        <option value="Heavy rain / weather" />
        <option value="Turf maintenance" />
        <option value="Private tournament / event" />
        <option value="Coaching batch" />
        <option value="Front desk hold" />
      </datalist>

      <div className={dash.card}>
        <div className={styles.slotsHead}>
          <h2 className={styles.dayTitle}>{heading}</h2>
          {view === 'day' && (
            <span className={styles.summary}>
              {cells.filter((c) => c.status === 'free').length} open · {new Set(cells.flatMap((c) => c.bookings.map((b) => b.id))).size} booked · {new Set(cells.flatMap((c) => c.blocks.map((b) => b.id))).size} blocked
            </span>
          )}
        </div>
        {view !== 'day' && (
          <div className={styles.legend}>
            <span><i className={`${styles.dot} ${styles.free}`} /> Free</span>
            <span><i className={`${styles.dot} ${styles.booked}`} /> Booked</span>
            <span><i className={`${styles.dot} ${styles.blocked}`} /> Blocked</span>
            <span><i className={`${styles.dot} ${styles.past}`} /> Over</span>
          </div>
        )}

        {view === 'week' && (
          <div className={styles.weekWrap}>
            <table className={styles.week}>
              <thead>
                <tr>
                  <th />
                  {weekDays.map((d) => (
                    <th key={d} className={d === today ? styles.todayCol : ''}>
                      <Link href={href(d, 'day')}>{formatDate(d, { weekday: 'short', day: 'numeric' })}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weekHours.map(([hour, label]) => (
                  <tr key={hour}>
                    <th scope="row">{label}</th>
                    {weekData.map((cells, i) => {
                      const c = cells.find((x) => x.hour === hour);
                      return (
                        <td key={weekDays[i]}>
                          {c ? (
                            <Link href={href(weekDays[i], 'day')} className={`${styles.cell} ${styles[c.status]}`} title={`${formatDate(weekDays[i])}, ${label}: ${statusText(c)}`} aria-label={`${formatDate(weekDays[i])} ${label}: ${statusText(c)}`}>
                              {c.status === 'past' ? '–' : c.status === 'free' && c.free === c.spaces ? '' : c.status === 'free' ? `${c.free}/${c.spaces} free` : statusText(c)}
                            </Link>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {view === 'month' && (
          <div className={styles.month}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n) => (
              <div key={n} className={styles.monthHead}>{n}</div>
            ))}
            {Array.from({ length: monthLead }, (_, i) => <div key={`lead-${i}`} />)}
            {monthDays.map((d) => {
              const month = cellsFor(d);
              const count = (st: Cell['status']) => month.filter((c) => c.status === st).length;
              const allPast = month.length > 0 && month.every((c) => c.status === 'past');
              const booked = new Set(month.flatMap((c) => c.bookings.map((b) => b.id))).size;
              // Share of the hours that could still be sold which are taken, court by court
              const playable = month.filter((c) => c.status !== 'past' && c.status !== 'blocked');
              const taken = playable.reduce((n, c) => n + Math.min(c.spaces - c.free, c.spaces), 0);
              const total = playable.reduce((n, c) => n + c.spaces, 0);
              const occupancy = total > 0 ? Math.round((taken / total) * 100) : 0;
              return (
                <Link key={d} href={href(d, 'day')} className={`${styles.day} ${d === today ? styles.dayToday : ''} ${allPast ? styles.dayPast : ''}`}>
                  <span className={styles.dayNum}>
                    {Number(d.slice(8))}
                    {!allPast && total > 0 && <span className={styles.occ}>{occupancy}%</span>}
                  </span>
                  <span className={styles.dayStats}>
                    {booked > 0 && <span className={`${styles.pill} ${styles.booked}`}>{booked} booked</span>}
                    {count('blocked') > 0 && <span className={`${styles.pill} ${styles.blocked}`}>{count('blocked')} blocked</span>}
                    {!allPast && <span className={`${styles.pill} ${styles.free}`}>{count('free')} free</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        {view === 'day' && (
        <div className={styles.grid}>
          {cells.map((c) => (
            <div key={c.hour} className={`${styles.slotTile} ${styles[`slot_${c.status === 'held' ? 'booked' : c.status}`]}`}>
              <div className={styles.slotTop}>
                <span className={styles.slotTime}>{formatHour(c.hour)} <small>to {formatHour(c.hour + 1)}</small></span>
                <span className={`${styles.badge} ${styles[c.status === 'held' ? 'booked' : c.status]}`}>{statusText(c)}</span>
              </div>
              <div className={styles.slotPrice}>
                {c.samePrice ? '' : 'from '}₹{c.price}
                {c.tags.length > 0 && <span className={styles.slotTag}>{c.tags.join(', ')}</span>}
              </div>
              {c.bookings.map((b) => (
                <Link key={b.id} href={`/partner/bookings?q=${encodeURIComponent(b.code)}`} className={styles.slotNote} title="Open this booking">
                  {b.customerName}{b.source === 'walk_in' ? ' (walk-in)' : ''}{where(b)} <NavIcon name="external" size={12} />
                </Link>
              ))}
              {c.blocks.map((block) => (
                <div key={block.id} className={styles.blockRow}>
                  <span className={styles.slotNote}>Blocked: {block.reason}{where(block)}</span>
                  {c.status !== 'past' && (
                    <ActionForm action={unblockSlot} inline>
                      <input type="hidden" name="blockId" value={block.id} />
                      <button className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>Reopen</button>
                    </ActionForm>
                  )}
                </div>
              ))}
              {c.status === 'free' && (
                <div className={styles.tileActions}>
                  {ctx.can('bookings') && date <= walkIn.maxDate && <WalkInPopup {...walkIn} day={date} hour={c.hour} className={styles.addLink} label={`Add a booking at ${formatHour(c.hour)}`}>+ Add booking</WalkInPopup>}
                  {(c.bookings.length === 0 || courts.length > 0) && (
                    <details className={styles.blockBox}>
                      <summary>Block this slot</summary>
                      <ActionForm action={blockSlot}>
                        <input type="hidden" name="date" value={date} />
                        <input type="hidden" name="hour" value={c.hour} />
                        {court ? <input type="hidden" name="courtId" value={court.id} /> : courts.length > 0 && (
                          <select name="courtId" aria-label="Where" defaultValue={c.bookings.length + c.blocks.length > 0 ? courts.find((x) => ![...c.bookings, ...c.blocks].some((b) => sameCourt(b.courtId, x.id)))?.id : ''} className={dash.input}>
                            {c.bookings.length + c.blocks.length === 0 && <option value="">Whole venue</option>}
                            {courts.filter((x) => ![...c.bookings, ...c.blocks].some((b) => sameCourt(b.courtId, x.id))).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                          </select>
                        )}
                        <input name="reason" aria-label="Reason for blocking" required maxLength={120} placeholder="Reason (e.g. maintenance)" list="block-reasons" className={dash.input} />
                        <button className={`${dash.btn} ${dash.btnSecondary}`}>Confirm block</button>
                      </ActionForm>
                    </details>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
