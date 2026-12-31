'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import WalkInForm from './bookings/WalkInForm';
import styles from './SettingsPopup.module.css';

type Props = React.ComponentProps<typeof WalkInForm> & { className?: string; label?: string; children: React.ReactNode };

// A link to the walk-in form that opens it as a centred card instead of leaving the page
export default function WalkInPopup({ className, label, children, ...form }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <a href="/partner/bookings#walk-in" className={className} aria-label={label} aria-haspopup="dialog" onClick={(e) => { e.preventDefault(); setOpen(true); }}>
        {children}
      </a>
      {open && createPortal(
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className={`${styles.popup} ${styles.narrow}`} aria-labelledby="walk-in-title" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div className={styles.body}>
            <button type="button" className={styles.close} onClick={(e) => e.currentTarget.closest('dialog')?.close()} aria-label="Close">
              <NavIcon name="close" size={18} />
            </button>
            <header className={styles.banner}>
              <h2 id="walk-in-title" className={styles.title}>New walk-in booking</h2>
            </header>
            <WalkInForm {...form} onBooked={() => setOpen(false)} />
          </div>
        </dialog>,
        document.querySelector('[data-partner]') ?? document.body,
      )}
    </>
  );
}
