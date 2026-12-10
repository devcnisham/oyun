'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LAUNCH_AT } from '@/modules/shared/backend/hosts';
import styles from '@/modules/web/frontend/launch/countdown/Countdown.module.css';

const pad = (n: number) => String(n).padStart(2, '0');

function remaining(now: number) {
  const left = Math.max(0, LAUNCH_AT - now);
  const s = Math.ceil(left / 1000);
  return {
    done: left === 0,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

export default function Countdown() {
  // Empty until mounted so the server and browser render the same thing
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const t = now === null ? null : remaining(now);

  if (t?.done) {
    return <Link className={styles.live} href="/" prefetch={false}>Visit OYUN</Link>;
  }

  const units = [
    { label: 'Days', value: t ? String(t.days) : '--' },
    { label: 'Hours', value: t ? pad(t.hours) : '--' },
    { label: 'Minutes', value: t ? pad(t.minutes) : '--' },
    { label: 'Seconds', value: t ? pad(t.seconds) : '--' },
  ];

  return (
    <div className={styles.wrap}>
      <div
        className={styles.grid}
        role="timer"
        aria-label={t ? `${t.days} days, ${t.hours} hours, ${t.minutes} minutes and ${t.seconds} seconds to launch` : 'Countdown to launch'}
      >
        {units.map((u) => (
          <div key={u.label} className={styles.unit}>
            <span className={styles.value} aria-hidden="true">
              {Array.from(u.value, (digit, place) => (
                <span className={styles.digitWindow} key={place}>
                  <span className={styles.digit} key={digit}>{digit}</span>
                </span>
              ))}
            </span>
            <span className={styles.label}>{u.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
