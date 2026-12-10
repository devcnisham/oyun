'use client';

import { useEffect, useRef } from 'react';
import styles from './Footer.module.css';

const LETTERS = ['O', 'Y', 'U', 'N'];

/** Big cropped wordmark. Its letters rise one after another each time it scrolls into view. */
export default function FooterWordmark() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Letters are visible in the server markup; they are only tucked away once we know we can bring them back.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) el.dataset.state = 'down';
      else if (entry.intersectionRatio >= 0.5) el.dataset.state = 'up';
    }, { threshold: [0, 0.5] });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} className={styles.watermark} aria-hidden="true">
    <svg viewBox="0 0 1200 160" role="presentation">
      {/* One full copy of the word per letter, with only that letter painted, so spacing matches the real word. */}
      {LETTERS.map((_, layer) => <text key={layer} x="50%" y="260" textAnchor="middle" fill="currentColor" fontSize="320" style={{ transitionDelay: `${layer * 130}ms` }}>
        {LETTERS.map((letter, i) => <tspan key={letter} fillOpacity={i === layer ? 1 : 0}>{letter}</tspan>)}
      </text>)}
    </svg>
  </div>;
}
