import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { balanceDue } from '@/modules/shared/lib/reports';
import { inr } from '@/modules/shared/frontend/dash/ui';
import { markPaid } from '@/modules/partner/backend/partner-actions';
import type { Booking } from '@/modules/shared/database/types';
import styles from './PayStatus.module.css';

// Paid, or the amount still to collect with a button to say the desk took it. Shown wherever a booking is listed.
export default function PayStatus({ booking, canMark }: { booking: Booking; canMark: boolean }) {
  if (booking.status === 'cancelled' || booking.status === 'refunded' || booking.status === 'no_show') return null;
  const due = balanceDue(booking);
  if (due === 0) return <span className={styles.paid}><i aria-hidden="true">✓</i> Paid</span>;
  return (
    <div className={styles.collect}>
      <span><strong>{inr(due)}</strong> to collect</span>
      {canMark && (
        <ActionForm action={markPaid} inline confirm={`Have you received ${inr(due)} from ${booking.customerName}?`}>
          <input type="hidden" name="bookingId" value={booking.id} />
          <button type="submit">Mark paid</button>
        </ActionForm>
      )}
    </div>
  );
}
