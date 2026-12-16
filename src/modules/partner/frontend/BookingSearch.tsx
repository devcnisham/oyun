'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { searchBookings, type BookingHit } from '@/modules/partner/backend/partner-actions';
import styles from './BookingSearch.module.css';

// Top bar search: matching bookings drop down as you type; Enter still opens the full list
export default function BookingSearch({ className }: { className?: string }) {
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<BookingHit[]>([]);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 769px)');
    const close = () => dialog.current?.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      searchBookings(q)
        .then((r) => { if (live) { setFailed(false); setHits(r); setAsked(q); setOpen(true); } })
        .catch(() => { if (live) { setFailed(true); setAsked(q); setOpen(true); } });
    }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const results = open && asked === q && q.trim().length >= 2 && (
        <ul role="list" className={styles.results}>
          {failed ? <li className={styles.none}>Search unavailable. Try again.</li> : hits.length === 0 ? (
            <li className={styles.none}>No booking matches &ldquo;{q}&rdquo;</li>
          ) : (
            hits.map((h) => (
              <li key={h.id}>
                <a href={`/partner/bookings?view=${h.view}&q=${encodeURIComponent(h.code)}`} onClick={() => { setOpen(false); dialog.current?.close(); }}>
                  <strong>{h.name}</strong>
                  <span>{h.code} · {h.phone}</span>
                  <small>{h.when} · {h.status}</small>
                </a>
              </li>
            ))
          )}
        </ul>
  );
  const input = (mobile: boolean) => (
    <input type="search" name={mobile ? undefined : "q"} value={q} onChange={e => setQ(e.target.value)}
      onFocus={() => setOpen(true)} onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}
      aria-label="Search bookings by name, phone or code" autoComplete="off"
      placeholder={mobile ? 'Name, phone or booking code' : 'Search bookings'} />
  );

  return (
    <form ref={box} action="/partner/bookings" method="get" role="search"
      className={`${styles.search} ${className ?? ''}`}
      onSubmit={e => {
        e.preventDefault();
        setOpen(false);
        dialog.current?.close();
        router.push(`/partner/bookings?q=${encodeURIComponent(q.trim())}`);
      }}>
      <button type="button" className={styles.trigger} aria-label="Search bookings" aria-haspopup="dialog" onClick={() => { dialog.current?.showModal(); dialog.current?.querySelector('input')?.focus(); }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      <div className={styles.desktop}>{input(false)}{results}</div>
      <dialog ref={dialog} className={styles.popup} aria-labelledby={listId}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}
        onClose={() => { setOpen(false); setQ(''); }}>
        <div className={styles.panel}>
          <h2 id={listId}>Search bookings</h2>
          <button type="button" className={styles.cancel} onClick={() => dialog.current?.close()}>Close</button>
          {input(true)}
          <button className={styles.submit} type="submit">Search</button>
          <div className={styles.matches} aria-live="polite">
            {q.trim().length < 2 ? 'Type at least 2 characters to see matches.' : results || 'Searching…'}
          </div>
        </div>
      </dialog>
    </form>
  );
}
