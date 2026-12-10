'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './venue-names.module.css';

type Venue = { id: string; label: string; className?: string };

const COLUMNS = 4;
const PHONE_COLUMNS = 2;
const PHONE = '(max-width: 760px)';
const HOLD_MS = 3000;
const STAGGER_MS = 140;
const EXIT_MS = 300; // the next name waits for the old one to leave, so the two never overlap

/** Venue names in four columns (two on phones). Each column slides up to its next venue, one after another. */
export default function HeroNames({ venues, linked = true }: { venues: Venue[]; linked?: boolean }) {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(COLUMNS);
  const columns = Array.from({ length: count }, (_, column) => venues.filter((_, i) => i % count === column));

  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const update = () => setCount(phone.matches ? PHONE_COLUMNS : COLUMNS);
    update();
    phone.addEventListener('change', update);
    return () => phone.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (paused || venues.length <= count || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setStep(s => s + 1), HOLD_MS);
    return () => clearInterval(timer);
  }, [paused, venues.length, count]);

  const Row = linked ? 'nav' : 'div';

  return <Row className={styles.heroNames} aria-label="Turfs and courts" role={linked ? undefined : 'group'}
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    {columns.map((items, column) => <div key={column} className={styles.nameSlot}>
      {items.map((venue, i) => {
        const current = i === step % items.length;
        const leaving = !current && step > 0 && i === (step - 1) % items.length;
        const moving = step > 0 && items.length > 1;
        const state = current ? (moving ? styles.nameIn : '') : leaving ? styles.nameOut : styles.nameWaiting;
        // Every venue stays in the markup so search engines can follow all the links.
        return <span key={venue.id} className={`${styles.nameItem} ${state}`} style={{ animationDelay: `${column * STAGGER_MS + (current ? EXIT_MS : 0)}ms` }}>
          {linked
            ? <Link prefetch={false} href={`/arenas/${venue.id}`} className={venue.className}>{venue.label}</Link>
            : <span className={`${styles.nameText} ${venue.className ?? ''}`}>{venue.label}</span>}
        </span>;
      })}
    </div>)}
  </Row>;
}
