'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

const SEEN_KEY = 'oyun_demo_notice_seen';
const SHOW_MS = 6000;

/** Shows its message the first time someone visits, for a few seconds, and never again in that browser. */
export default function DemoNotice({ style, children }: { style: CSSProperties; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Storage can be blocked; then the notice simply shows on every visit.
    let seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch {}
    const timer = setTimeout(() => {
      setHidden(true);
      try { localStorage.setItem(SEEN_KEY, '1'); } catch {}
    }, seen ? 0 : SHOW_MS);
    return () => clearTimeout(timer);
  }, []);

  return hidden ? null : <p role="note" style={style}>{children}</p>;
}
