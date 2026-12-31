'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './BookingAlerts.module.css';

export interface RecentBooking {
  id: string;
  name: string;
  when: string;
}

const SOUND_KEY = 'oyun-partner-sound';

// Checks for new online bookings every 30 seconds while the tab is open, and tells you when one arrives
export default function BookingAlerts({ bookings }: { bookings: RecentBooking[] }) {
  const router = useRouter();
  const seen = useRef<Set<string>>(new Set(bookings.map((b) => b.id)));
  const [fresh, setFresh] = useState<RecentBooking[]>([]);
  // Nothing is drawn until a booking arrives, so reading the saved choice here cannot disagree with the server's page
  const [sound, setSound] = useState(() => typeof window !== 'undefined' && localStorage.getItem(SOUND_KEY) === 'on');


  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [router]);

  useEffect(() => {
    const arrived = bookings.filter((b) => !seen.current.has(b.id));
    if (!arrived.length) return;
    arrived.forEach((b) => seen.current.add(b.id));
    setFresh((list) => [...arrived, ...list].slice(0, 4));
    if (localStorage.getItem(SOUND_KEY) === 'on') beep();
  }, [bookings]);

  useEffect(() => {
    // Only the prefix is ours; the rest is the title of whichever page is open now
    const plain = document.title.replace(/^\(\d+\) New booking · /, '');
    document.title = fresh.length ? `(${fresh.length}) New booking · ${plain}` : plain;
  }, [fresh.length]);

  if (!fresh.length) return null;
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {fresh.map((b) => (
        <div key={b.id} className={styles.toast}>
          <div>
            <strong>New online booking</strong>
            <span>{b.name} · {b.when}</span>
          </div>
          <Link href="/partner/bookings" onClick={() => setFresh((l) => l.filter((x) => x.id !== b.id))}>View</Link>
          <button type="button" aria-label="Dismiss" onClick={() => setFresh((l) => l.filter((x) => x.id !== b.id))}>×</button>
        </div>
      ))}
      <button
        type="button"
        className={styles.sound}
        onClick={() => {
          const next = !sound;
          setSound(next);
          localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
          if (next) beep();
        }}
      >
        Sound {sound ? 'on' : 'off'}
      </button>
    </div>
  );
}

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // no sound where the browser will not allow it
  }
}
