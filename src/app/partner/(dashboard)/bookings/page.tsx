import Link from 'next/link';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { Badge, Empty, PageHeader, Tabs, dash, inr } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { cancelBooking } from '@/modules/partner/backend/partner-actions';
import { getDb } from '@/modules/shared/database/store';
import { formatDate, istNow } from '@/modules/shared/lib/time';
import { byPlayTime, playingDay } from '@/modules/shared/lib/courts';
import { walkInSetup, whereText } from '@/modules/partner/database/day-plan';
import WalkInPopup from '@/modules/partner/frontend/WalkInPopup';
import { balanceDue } from '@/modules/shared/lib/reports';
import PayStatus from '@/modules/partner/frontend/PayStatus';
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
  const search = q.trim().toLowerCase();
  // A search looks through every booking; the tabs narrow it only when one is picked
  const view = VIEWS.some((v) => v.key === rawView) ? rawView! : search ? 'all' : 'today';
  const db = await getDb();
  const now = istNow();
  const today = playingDay(ctx.turf, now);

  let list = db.bookings.filter((b) => b.turfId === ctx.turf.id);
  if (view === 'today') list = list.filter((b) => b.date === today && !['cancelled', 'refunded'].includes(b.status));
  if (view === 'upcoming') list = list.filter((b) => b.date > today && b.status === 'confirmed');
  if (view === 'past') list = list.filter((b) => b.date < today && !['cancelled', 'refunded'].includes(b.status));
  if (view === 'cancelled') list = list.filter((b) => ['cancelled', 'refunded'].includes(b.status));
  if (search) list = list.filter((b) => b.customerName.toLowerCase().includes(search) || b.customerPhone.includes(search) || b.code.toLowerCase().includes(search));
  const inOrder = byPlayTime(ctx.turf);
  list.sort((a, b) => (view === 'today' || view === 'upcoming' ? inOrder(a, b) : inOrder(b, a)));
  const paged = paginate(list, pageParam, 50);
  const shown = paged.items;

  return (
    <div className={dash.page}>
      <PageHeader title="Bookings">
        <WalkInPopup {...walkInSetup(db, ctx.turf, now)} className={dash.btn}>+ New walk-in</WalkInPopup>
        <a href="/partner/bookings/export" className={`${dash.btn} ${dash.btnSecondary}`} download>Export CSV</a>
      </PageHeader>

      <div className={dash.card}>
        <CourtTimeline ctx={ctx} flat />

        <hr className={styles.rule} />

        <div className={dash.cardHeader}>
          <Tabs items={VIEWS.map((v) => ({ ...v, href: `/partner/bookings?view=${v.key}` }))} active={view} />
          <form className={dash.inline}>
            <input name="q" aria-label="Search bookings by name, phone or code" defaultValue={q} placeholder="Name, phone or code" className={dash.input} style={{ width: 220 }} />
            <button className={`${dash.btn} ${dash.btnSecondary}`}>Search</button>
          </form>
        </div>
        {shown.length === 0 ? (
          <Empty title={search ? `Nothing found for “${q.trim()}”` : 'No bookings here'}>{search ? 'Check the spelling, or try the phone number or booking code.' : 'Try another tab, or add a walk-in with the button at the top.'}</Empty>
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
                    {b.code} · {b.customerPhone}{whereText(ctx.turf, b)}
                  </span>
                </div>
                <div className={styles.bookingMoney}>
                  <PayStatus booking={b} canMark={ctx.can('checkin')} />
                  <strong>{inr(b.pricing.total)}</strong>
                </div>
                <div className={styles.bookingActions}>
                  <Link href={`/partner/invoices/${b.id}`} className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>Invoice</Link>
                  {b.status === 'confirmed' && (
                    <ActionForm action={cancelBooking} inline confirm={`Cancel ${b.customerName}'s booking on ${formatDate(b.date)}, ${b.timeLabel}? This cannot be undone.`}>
                      <input type="hidden" name="bookingId" value={b.id} />
                      <button className={`${dash.btn} ${dash.btnDanger} ${dash.btnSm}`}>Cancel</button>
                    </ActionForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pager info={paged} basePath="/partner/bookings" params={search && view === 'all' ? { q } : { view, q }} />
      </div>
    </div>
  );
}
