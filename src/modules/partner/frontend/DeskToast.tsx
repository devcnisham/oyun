'use client';

import { useEffect, useState } from 'react';
import styles from './BookingAlerts.module.css';

const EVENT = 'oyun-desk-done';

// Booking a free hour takes away the very tile (and popup) the form was opened from, and its message with it.
// This says it from the layout instead, so the desk always gets to read the booking code out.
export const deskDone = (message: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));

export default function DeskToast() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(''), 15_000);
    };
    window.addEventListener(EVENT, show);
    return () => { window.removeEventListener(EVENT, show); clearTimeout(timer); };
  }, []);

  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {message && (
        <div className={styles.toast}>
          <div><span className={styles.said}>{message}</span></div>
          <button type="button" aria-label="Dismiss" onClick={() => setMessage('')}>×</button>
        </div>
      )}
    </div>
  );
}
