import Link from 'next/link';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { Badge, Empty, PageHeader, Tabs, dash, inr } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { cancelBooking } from '@/modules/partner/backend/partner-actions';
import { getDb } from '@/modules/shared/database/store';
import { addDays, formatDate, istNow } from '@/modules/shared/lib/time';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import { balanceDue } from '@/modules/shared/lib/reports';
import PayStatus from '@/modules/partner/frontend/PayStatus';
import { halfNote } from '@/modules/shared/lib/pricing';
import { paginate } from '@/modules/shared/lib/paginate';
import Pager from '@/modules/shared/frontend/dash/Pager';
import styles from '../PartnerDashboard.module.css';
import CourtTimeline from '@/modules/partner/frontend/CourtTimeline';

const VIEWS = [
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default async function PartnerBookings({ searchParams }: { searchParams: Promise<{ view?: string; q?: string; page?: string }> }) {
  const ctx = await requirePartner('bookings');
  const { view: rawView, q = '', page: pageParam } = await searchParams;
  const view = VIEWS.some((v) => v.key === rawView) ? rawView! : 'today';
  const db = await getDb();
  const now = istNow();
  const search = q.trim().toLowerCase();

  let list = db.bookings.filter((b) => b.turfId === ctx.turf.id);
  if (view === 'today') list = list.filter((b) => b.date === now.date && !['cancelled', 'refunded'].includes(b.status));
  if (view === 'upcoming') list = list.filter((b) => b.date > now.date && b.status === 'confirmed');
  if (view === 'past') list = list.filter((b) => b.date < now.date && !['cancelled', 'refunded'].includes(b.status));
  if (view === 'cancelled') list = list.filter((b) => ['cancelled', 'refunded'].includes(b.status));
  if (search) list = list.filter((b) => b.customerName.toLowerCase().includes(search) || b.customerPhone.includes(search) || b.code.toLowerCase().includes(search));
  list.sort((a, b) => (view === 'past' || view === 'cancelled' ? b.date.localeCompare(a.date) || b.hour - a.hour : a.date.localeCompare(b.date) || a.hour - b.hour));
  const paged = paginate(list, pageParam, 50);
  const shown = paged.items;

  return (
    <div className={dash.page}>
      <PageHeader title="Bookings">
        <WalkInPopup turfId={ctx.turf.id} today={now.date} maxDate={addDays(now.date, 14)} addOns={db.addOns.filter((a) => a.turfId === ctx.turf.id && a.active)} className={dash.btn}>+ New walk-in</WalkInPopup>
        <a href="/partner/bookings/export" className={`${dash.btn} ${dash.btnSecondary}`} download>Export CSV</a>
      </PageHeader>

      <div className={dash.card}>
        <CourtTimeline ctx={ctx} flat />

        <hr className={styles.rule} />

        <div className={dash.cardHeader}>
          <Tabs items={VIEWS.map((v) => ({ ...v, href: `/partner/bookings?view=${v.key}` }))} active={view} />
          <form className={dash.inline}>
            <input type="hidden" name="view" value={view} />
            <input name="q" aria-label="Search bookings by name, phone or code" defaultValue={q} placeholder="Name, phone or code" className={dash.input} style={{ width: 220 }} />
            <button className={`${dash.btn} ${dash.btnSecondary}`}>Search</button>
          </form>
        </div>
        {shown.length === 0 ? (
          <Empty title="No bookings here">Nothing matches this view. Try another tab, or add a walk-in with the button at the top.</Empty>
        ) : (
          <ul className={styles.bookingList}>
            {shown.map((b) => (
              <li key={b.id} className={styles.bookingRow} data-due={balanceDue(b) > 0}>
                <div className={styles.bookingWhen}>
                  <strong>{b.timeLabel.split(' – ')[0]}</strong>
                  <span>{formatDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                </div>
                <div className={styles.bookingWho}>
                  <strong>{b.customerName}{b.status !== 'confirmed' && <Badge status={b.status} />}</strong>
                  <span>
                    <b data-online={b.source === 'online'}>{b.source === 'walk_in' ? 'Walk-in' : b.paymentMode === 'venue' ? 'Online · pay at venue' : 'Online'}</b>
                    {b.code} · {b.customerPhone}{halfNote(b.pitch, ctx.turf.halfNames)}
                  </span>
                </div>
                <div className={styles.bookingMoney}>
                  <PayStatus booking={b} canMark={ctx.can('checkin')} />
                  <strong>{inr(b.pricing.total)}</strong>
                </div>
                <div className={styles.bookingActions}>
                  <Link href={`/partner/invoices/${b.id}`} className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>Invoice</Link>
                  {b.status === 'confirmed' && (
                    <ActionForm action={cancelBooking} inline confirm={`Cancel ${b.customerName}'s booking?`}>
                      <input type="hidden" name="bookingId" value={b.id} />
                      <button className={`${dash.btn} ${dash.btnDanger} ${dash.btnSm}`}>Cancel</button>
                    </ActionForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pager info={paged} basePath="/partner/bookings" params={{ view, q }} />
      </div>
    </div>
  );
}
