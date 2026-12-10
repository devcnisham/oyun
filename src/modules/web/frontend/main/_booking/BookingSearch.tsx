'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import SearchAutocomplete from '@/modules/web/frontend/SearchAutocomplete';
import { SPORTS, sportHref } from '@/modules/web/lib/sports';
import styles from './BookingSearch.module.css';

const magnifier = <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>;

export default function BookingSearch({ className }: { className: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState('');
  const close = () => dialog.current?.close();

  // ⌘K (Ctrl+K on Windows) opens and closes the search. Only the copy whose button is on screen answers.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k' || !trigger.current?.getClientRects().length) return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else dialog.current?.showModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return <>
    <button ref={trigger} type="button" className={className} aria-label="Search venues" aria-keyshortcuts="Meta+K Control+K" title="Search (⌘K)" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>{magnifier}</svg>
    </button>
    {/* A click on the dialog element itself is a click on the backdrop. */}
    <dialog ref={dialog} className={styles.dialog} aria-label="Search venues" onClick={event => { if (event.target === event.currentTarget || (event.target as Element).closest('a')) close(); }}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <h2 className={styles.title}>Find your game</h2>
          <button type="button" className={styles.close} aria-label="Close search" onClick={close}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <form action="/arenas" method="get" role="search" aria-label="Find a venue" className={styles.field}>
          <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>{magnifier}</svg>
          <SearchAutocomplete name="q" value={query} onChange={setQuery} label="Search a venue or area" placeholder="Venue or area" />
          <button type="submit" className={styles.submit}>Search</button>
        </form>
        <p className={styles.label}>Browse by sport</p>
        <div className={styles.chips}>
          {SPORTS.filter(sport => sport.value !== 'Padel').map(sport => <Link key={sport.value} href={sportHref(sport.value)}>{sport.label}</Link>)}
        </div>
        <Link href="/arenas" className={styles.all}>See all venues</Link>
      </div>
    </dialog>
  </>;
}
