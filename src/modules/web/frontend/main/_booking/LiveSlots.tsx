'use client';

import { useEffect, useState } from 'react';
import { countOpenSlots } from '@/modules/web/backend/booking-actions';
import type { TurfSummary } from '@/modules/shared/database/types';
import styles from './LiveSlots.module.css';
import UpcomingGame from './UpcomingGame';
import AnimatedSlotCount from './AnimatedSlotCount';

type Snapshot = { key: string; count: number; error: boolean };

export default function LiveSlots({ turfs }: { turfs: TurfSummary[] }) {
  const key = turfs.map(t => t.id).join('|');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (!active || pending || document.hidden) return;
      pending = true;
      try {
        const count = await countOpenSlots(key ? key.split('|') : []);
        if (active) setSnapshot({ key, count, error: false });
      } catch {
        if (active) setSnapshot({ key, count: 0, error: true });
      } finally {
        pending = false;
      }
    };
    // Coalesce quick filter changes and cancelled mounts.
    const initial = window.setTimeout(refresh, 120);
    const timer = window.setInterval(() => void refresh(), 30_000);
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', visible);
    return () => { active = false; window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [key]);
  const ready = snapshot?.key === key;
  const count = ready ? snapshot.count : turfs.reduce((total, turf) => total + turf.availableToday, 0);
  return <section data-home-reveal className={styles.banner} aria-label="Live slot availability">
    <div className={styles.panels} tabIndex={0} aria-label="Open slots and your next game" onKeyDown={e => { if (e.target !== e.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); e.currentTarget.scrollBy({left: (e.key === 'ArrowRight' ? 1 : -1) * e.currentTarget.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); }}>
    <div className={styles.summary}>
    <p className={styles.eyebrow}>TODAY ON OYUN</p>
    <div role="status" aria-live="polite" aria-label={ready && snapshot.error ? undefined : `${count} open slots`}>{ready && snapshot.error ? <p className={styles.loading}>Check venues for live availability</p> : <p className={styles.total} aria-hidden="true"><strong><AnimatedSlotCount value={count} /></strong> open slots</p>}</div>
    <p className={styles.caption}>Your next game starts here.</p>
    </div>
    <UpcomingGame />
    </div>
  </section>;
}
