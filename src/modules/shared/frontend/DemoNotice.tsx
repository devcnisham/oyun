'use client';

import { useEffect, useState } from 'react';
import styles from './DemoNotice.module.css';

const CLOSED_KEY = 'oyun_demo_notice_closed';

/** A notification card that stays until the visitor closes it, then never comes back in that browser. */
export default function DemoNotice({ title, children }: { title: string; children: string }) {
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    // Storage can be blocked; then the notice simply shows on every visit.
    try {
      if (localStorage.getItem(CLOSED_KEY) === '1') queueMicrotask(() => setClosed(true));
    } catch {}
  }, []);

  if (closed) return null;

  const close = () => {
    setClosed(true);
    try { localStorage.setItem(CLOSED_KEY, '1'); } catch {}
  };

  return (
    <div role="note" className={styles.card}>
      <span className={styles.icon} aria-hidden="true">!</span>
      <p><strong>{title}</strong>{children}</p>
      <button type="button" onClick={close} aria-label="Close demo notice">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
  );
}
