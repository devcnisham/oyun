import Link from 'next/link';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { Badge, Empty, PageHeader, Stat, dash, inr, tableScroll } from '@/modules/shared/frontend/dash/ui';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { updateBusiness } from '@/modules/partner/backend/partner-actions';
import { commissionFor, gstSplit } from '@/modules/shared/lib/pricing';
import { bookingRevenue, payoutWeeks, type PayoutWeek } from '@/modules/shared/lib/reports';
import { getDb } from '@/modules/shared/database/store';
import { formatDate, istNow } from '@/modules/shared/lib/time';

// Only a payout record makes a week 'Paid'. A Wednesday going by does not.
const WEEK_STATUS: Record<PayoutWeek['status'], [badge: string, label: string]> = {
  in_progress: ['confirmed', 'In progress'],
  nothing_due: ['cancelled', 'Nothing due'],
  scheduled: ['pending', 'Scheduled'],
  awaiting: ['pending', 'Awaiting payout'],
  paid: ['active', 'Paid'],
  on_hold: ['no_show', 'On hold'],
};

export default async function PayoutsPage() {
  const ctx = await requirePartner('payouts');
  const db = await getDb();
  const now = istNow();
  const weeks = payoutWeeks(db, ctx.turf, now.date, 8);
  const rate = commissionFor(db, ctx.turf);
  const business = ctx.partner.business;

  const month = now.date.slice(0, 7);
  const monthBookings = db.bookings.filter((b) => b.turfId === ctx.turf.id && b.date.startsWith(month) && bookingRevenue(b) > 0);
  const monthRevenue = monthBookings.reduce((s, b) => s + bookingRevenue(b), 0);
  const monthGst = monthBookings.reduce((s, b) => s + gstSplit(bookingRevenue(b), db.settings.gstPercent).tax, 0);
  const paidOut = weeks.reduce((s, w) => s + w.paidOut, 0);
  const pending = weeks.reduce((s, w) => s + Math.max(0, w.payout - w.paidOut), 0);

  const recent = db.bookings
    .filter((b) => b.turfId === ctx.turf.id && bookingRevenue(b) > 0 && b.date <= now.date)
    .sort((a, b) => b.date.localeCompare(a.date) || b.hour - a.hour)
    .slice(0, 25);

  return (
    <div className={dash.page}>
      <PageHeader title="Payouts & GST" desc={`Online payments are settled weekly (Monday–Sunday, paid the following Wednesday). Platform commission: ${rate}%.`}>
        <a href="/partner/payouts/export" className={`${dash.btn} ${dash.btnSecondary}`}>Download CSV</a>
      </PageHeader>

      {!business.gstin && (
        <p className={dash.notice}>Add your GSTIN below to issue GST tax invoices. Until then players get payment receipts.</p>
      )}

      <div className={dash.stats}>
        <Stat label="Revenue this month" value={inr(monthRevenue)} hint={`${monthBookings.length} bookings`} />
        <Stat label="GST in this month's revenue" value={inr(monthGst)} hint={`${db.settings.gstPercent}% included in prices`} />
        <Stat label="Paid out (8 weeks)" value={inr(paidOut)} />
        <Stat label="Pending payout" value={inr(pending)} hint="online payments not paid out yet" />
      </div>

      <div className={dash.card}>
        <div className={dash.cardHeader}><h2 className={dash.cardTitle}>Weekly settlements</h2></div>
        <div {...tableScroll}>
          <table className={`${dash.table} ${dash.stack}`}>
            <thead>
              <tr>
                <th>Week</th><th className={dash.num}>Bookings</th><th className={dash.num}>Total revenue</th>
                <th className={dash.num}>Collected online</th><th className={dash.num}>Commission</th>
                <th className={dash.num}>GST on commission</th><th className={dash.num}>Payout</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.weekStart}>
                  <td className={dash.strong} data-label="Week">{formatDate(w.weekStart, { day: 'numeric', month: 'short' })} – {formatDate(w.weekEnd, { day: 'numeric', month: 'short' })}</td>
                  <td className={dash.num} data-label="Bookings">{w.bookings}</td>
                  <td className={dash.num} data-label="Revenue">{inr(w.gross)}</td>
                  <td className={dash.num} data-label="Online">{inr(w.online)}</td>
                  <td className={dash.num} data-label="Commission">{w.commission ? `−${inr(w.commission)}` : inr(0)}</td>
                  <td className={dash.num} data-label="GST">{w.commissionGst ? `−${inr(w.commissionGst)}` : inr(0)}</td>
                  <td className={`${dash.num} ${dash.strong}`} data-label="Payout">{inr(w.payout)}</td>
                  <td data-label="Status"><div><Badge status={WEEK_STATUS[w.status][0]} label={WEEK_STATUS[w.status][1]} />{w.status === 'scheduled' && <div className={dash.muted}>on {formatDate(w.payoutDate)}</div>}{w.utr && <div className={dash.muted}>UTR {w.utr}</div>}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={dash.muted} style={{ marginTop: 12 }}>Walk-in cash/UPI payments go straight to you, so they count in revenue but not in payouts.</p>
      </div>

      <div className={dash.grid2}>
        <div className={dash.card}>
          <div className={dash.cardHeader}><h2 className={dash.cardTitle}>Invoices</h2></div>
          {recent.length === 0 ? <Empty title="No invoices yet">Every paid booking gets one, ready to print or share.</Empty> : <div {...tableScroll}>
            <table className={`${dash.table} ${dash.stack}`}>
              <thead><tr><th>Invoice</th><th>Player</th><th className={dash.num}>Amount</th><th></th></tr></thead>
              <tbody>
                {recent.map((b) => (
                  <tr key={b.id}>
                    <td data-label="Invoice"><div>INV-{b.code.slice(3)}<div className={dash.muted}>{formatDate(b.date)}</div></div></td>
                    <td data-label="Player">{b.customerName}</td>
                    <td className={dash.num} data-label="Amount">{inr(b.pricing.total)}</td>
                    <td data-label=""><Link href={`/partner/invoices/${b.id}`} className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
        </div>

        <div className={dash.card}>
          <div className={dash.cardHeader}>
            <div>
              <h2 className={dash.cardTitle}>Business details</h2>
              <p className={dash.cardDesc}>Printed on every invoice.</p>
            </div>
          </div>
          <ActionForm action={updateBusiness}>
            <label className={dash.field}>
              <span className={dash.label}>Legal business name</span>
              <input name="legalName" defaultValue={business.legalName} required className={dash.input} />
            </label>
            <label className={dash.field}>
              <span className={dash.label}>GSTIN (optional)</span>
              <input name="gstin" defaultValue={business.gstin} maxLength={15} placeholder="29ABCDE1234F1Z5" className={dash.input} />
            </label>
            <label className={dash.field}>
              <span className={dash.label}>Billing address</span>
              <textarea name="address" defaultValue={business.address} required className={dash.textarea} />
            </label>
            <div className={dash.actions}><button className={dash.btn}>Save details</button></div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}
