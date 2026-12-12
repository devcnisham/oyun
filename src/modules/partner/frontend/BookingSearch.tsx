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
  // Phones show an icon; tapping it opens the field as a bar across the top
  const [expanded, setExpanded] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (expanded) field.current?.focus();
  }, [expanded]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      searchBookings(q)
        .then((r) => { if (live) { setHits(r); setAsked(q); setOpen(true); } })
        .catch(() => { if (live) setHits([]); });
    }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <form ref={box} action="/partner/bookings" method="get" role="search" data-open={expanded} className={`${styles.search} ${className ?? ''}`} onSubmit={(e) => { e.preventDefault(); setOpen(false); setExpanded(false); router.push(`/partner/bookings?q=${encodeURIComponent(q)}`); }}>
      <button type="button" className={styles.trigger} aria-label="Search bookings" onClick={() => setExpanded(true)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      <div className={styles.panel}>
      <input
        ref={field}
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); setExpanded(false); } }}
        aria-label="Search bookings by name, phone or code"
        autoComplete="off"
        placeholder="Search bookings"
      />
      <button type="button" className={styles.cancel} onClick={() => { setExpanded(false); setOpen(false); }}>Cancel</button>
      </div>
      {open && asked === q && q.trim().length >= 2 && (
        <ul id={listId} className={styles.results}>
          {hits.length === 0 ? (
            <li className={styles.none}>No booking matches &ldquo;{q}&rdquo;</li>
          ) : (
            hits.map((h) => (
              <li key={h.id}>
                <a href={`/partner/bookings?view=${h.view}&q=${encodeURIComponent(h.code)}`} onClick={() => { setOpen(false); setExpanded(false); }}>
                  <strong>{h.name}</strong>
                  <span>{h.code} · {h.phone}</span>
                  <small>{h.when} · {h.status}</small>
                </a>
              </li>
            ))
          )}
        </ul>
      )}
    </form>
  );
}
