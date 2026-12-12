'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import popup from './SettingsPopup.module.css';
import styles from './BookingPreview.module.css';

export interface PreviewBooking {
  name: string;
  start: string;
  range: string;
  code: string;
  phone: string;
  status: string;
  money?: { total: string; paid: string; due: string | null }; // left out for staff who may not see it
  checkInHref?: string;
  invoiceHref?: string;
}

// Anything wrapped in this opens the booking as a ticket. Its hit area covers the nearest positioned card.
export default function BookingPreview({ booking: b, className, children }: { booking: PreviewBooking; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${styles.trigger} ${className ?? ''}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && createPortal(
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className={`${popup.popup} ${styles.ticket}`} aria-label={`Booking for ${b.name}`} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <button type="button" className={popup.close} onClick={(e) => e.currentTarget.closest('dialog')?.close()} aria-label="Close">
            <NavIcon name="close" size={28} />
          </button>
          <header className={styles.top}>
            <span className={styles.status}>{b.status}</span>
            <p className={styles.time}>{b.start}</p>
            <p className={styles.range}>Today · {b.range}</p>
            <h2>{b.name}</h2>
            <a href={`tel:${b.phone}`}>{b.phone}</a>
          </header>
          <div className={styles.stub}>
            <p className={styles.code}>{b.code}</p>
            {b.money && (
              <dl className={styles.money}>
                <div><dt>Total</dt><dd>{b.money.total}</dd></div>
                <div><dt>Paid</dt><dd>{b.money.paid}</dd></div>
                <div data-due={Boolean(b.money.due)}><dt>To collect</dt><dd>{b.money.due ?? 'Nothing'}</dd></div>
              </dl>
            )}
            <div className={styles.actions}>
              {b.checkInHref && <Link href={b.checkInHref} className={styles.primary}>Check in</Link>}
              {b.invoiceHref && <Link href={b.invoiceHref} className={styles.secondary}>Invoice</Link>}
            </div>
          </div>
        </dialog>,
        document.querySelector('[data-partner]') ?? document.body,
      )}
    </>
  );
}
