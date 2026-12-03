'use client';

import Link from 'next/link';
import { useCallback, useRef } from 'react';
import styles from './BookingLink.module.css';

export default function BookingDialog({ href, onClose }: { href: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const openDialog = useCallback((element: HTMLDialogElement | null) => {
    dialog.current = element;
    if (element && !element.open) element.showModal();
  }, []);
  const loginHref = href.startsWith('/') ? '/login?redirect_url=%2Fbooking' : 'https://book.oyun.co.in/login?redirect_url=%2F';

  return (
    <dialog ref={openDialog} onClose={onClose} className={styles.dialog} aria-label="Welcome to OYUN" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.content}>
        <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg></button>
        <span className={styles.brand}>OYUN</span>
        <h2>Ready for your next game?</h2>
        <p>Sign in to manage your bookings and save your favourite venues.</p>
        <Link prefetch={false} href={loginHref} className={styles.signin}>Sign in / Register</Link>
        <Link prefetch={false} href={href} className={styles.skip} onClick={() => dialog.current?.close()}>Skip for now</Link>
      </div>
    </dialog>
  );
}
