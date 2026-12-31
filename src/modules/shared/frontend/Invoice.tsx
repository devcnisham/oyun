import { rupees as inr } from '@/modules/shared/lib/format';
import { maskPhone } from '@/modules/shared/lib/phone';
import { gstSplit } from '@/modules/shared/lib/pricing';
import { spaceName } from '@/modules/shared/lib/courts';
import { balanceDue } from '@/modules/shared/lib/reports';
import { formatDate, formatDateTime, formatSlotRange } from '@/modules/shared/lib/time';
import type { Booking, Partner, PlatformSettings, Turf } from '@/modules/shared/database/types';
import styles from '@/modules/shared/frontend/Invoice.module.css';

interface InvoiceProps {
  booking: Booking;
  turf: Turf;
  partner: Partner | null;
  settings: PlatformSettings;
  hidePhone?: boolean; // for the public invoice link: show only the first and last two digits
}

// Tax invoice issued by the turf (supplier) to the player. Prices include GST.
export default function Invoice({ booking, turf, partner, settings, hidePhone = false }: InvoiceProps) {
  const p = booking.pricing;
  // Paid up front, then whatever the desk took. A checked-in player has settled the rest at the venue.
  const settled = booking.status === 'checked_in' ? p.total : booking.amountPaid + (booking.paymentMode === 'venue' ? 0 : booking.cashCollected?.amount ?? 0);
  const atVenue = settled - booking.amountPaid;
  const due = balanceDue(booking);
  const closed = booking.status === 'cancelled' || booking.status === 'refunded';
  const gst = gstSplit(p.total, settings.gstPercent);
  const business = partner?.business;
  const lines = [
    { label: `Venue booking — ${formatDate(booking.date, { day: 'numeric', month: 'short', year: 'numeric' })}, ${booking.timeLabel || formatSlotRange(booking.hour, booking.durationMinutes, booking.startMinute)}${spaceName(turf, booking) ? ` · ${spaceName(turf, booking)}` : ''}`, amount: p.slotPrice },
    ...(p.offer ? [p.offer] : []),
    ...(p.promo ? [p.promo] : []),
    ...booking.addOns.map((a) => ({ label: `${a.name} × ${a.qty}`, amount: a.price * a.qty })),
    ...(p.walletDeduction ? [{ label: 'Paid from OYUN wallet', amount: -p.walletDeduction }] : []),
  ];

  return (
    <article className={styles.invoice}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{business?.gstin ? 'Tax Invoice' : 'Booking Receipt'}</h1>
          <p className={styles.meta}>Invoice no. INV-{booking.code.slice(3)}</p>
          <p className={styles.meta}>Issued {formatDateTime(booking.createdAt)}</p>
          {closed && <p className={styles.meta}><strong>{booking.status === 'refunded' ? 'Cancelled and refunded' : 'Cancelled'}</strong></p>}
        </div>
        <div className={styles.brand}>OYUN</div>
      </header>

      <section className={styles.parties}>
        <div>
          <h2 className={styles.partyLabel}>From</h2>
          <p className={styles.partyName}>{business?.legalName || turf.ownerName}</p>
          <p>{turf.name}</p>
          <p>{business?.address || turf.location}</p>
          {business?.gstin && <p>GSTIN: {business.gstin}</p>}
          <p>State: Karnataka (State Code 29)</p>
        </div>
        <div>
          <h2 className={styles.partyLabel}>Billed to</h2>
          <p className={styles.partyName}>{booking.customerName}</p>
          <p>+91 {hidePhone ? maskPhone(booking.customerPhone) : booking.customerPhone}</p>
          <p>Booking code: {booking.code}</p>
          <p>Place of supply: Karnataka (29)</p>
        </div>
      </section>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Description</th>
            <th className={styles.num}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>{l.label}</td>
              <td className={styles.num}>{l.amount < 0 ? `−${inr(-l.amount)}` : inr(l.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {business?.gstin && settings.gstPercent > 0 && (
            <>
              <tr>
                <td>Taxable value</td>
                <td className={styles.num}>{inr(gst.taxable)}</td>
              </tr>
              <tr>
                <td>CGST @ {settings.gstPercent / 2}%</td>
                <td className={styles.num}>{inr(gst.cgst)}</td>
              </tr>
              <tr>
                <td>SGST @ {settings.gstPercent / 2}%</td>
                <td className={styles.num}>{inr(gst.sgst)}</td>
              </tr>
            </>
          )}
          <tr className={styles.total}>
            <td>Total{business?.gstin ? ' (incl. GST)' : ''}</td>
            <td className={styles.num}>{inr(p.total)}</td>
          </tr>
          <tr>
            <td>{booking.paymentMode === 'venue' ? 'Paid at venue' : `Paid ${booking.paymentMode === 'advance' ? '(advance)' : `(${booking.paymentMode})`}`}</td>
            <td className={styles.num}>{inr(booking.amountPaid)}</td>
          </tr>
          {atVenue > 0 && (
            <tr>
              <td>Paid at venue</td>
              <td className={styles.num}>{inr(atVenue)}</td>
            </tr>
          )}
          {due > 0 && (
            <tr>
              <td>Balance due at venue</td>
              <td className={styles.num}>{inr(due)}</td>
            </tr>
          )}
        </tfoot>
      </table>

      <footer className={styles.footer}>
        {business?.gstin ? 'SAC 999652 — Sports and recreational services. ' : 'This venue has not added a GSTIN; this is a payment receipt, not a tax invoice. '}
        Questions? {settings.supportEmail}{settings.supportPhone ? ` · ${settings.supportPhone}` : ''}
      </footer>
    </article>
  );
}
