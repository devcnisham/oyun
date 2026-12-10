'use client';

import { useEffect, useRef } from 'react';
import styles from './page.module.css';

const LETTERS = ['O', 'Y', 'U', 'N'];

/** The footer wordmark. Its letters rise one after another each time it scrolls into view. */
export default function RisingWordmark() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Visible in the server markup; letters are only tucked away once we know we can bring them back.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) el.dataset.state = 'down';
      else if (entry.intersectionRatio >= 0.4) el.dataset.state = 'up';
    }, { threshold: [0, 0.4] });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <svg ref={ref} className={styles.bigWord} viewBox="0 0 1200 290" aria-hidden="true">
    {/* One full copy of the word per letter, with only that letter painted, so spacing matches the real word. */}
    {LETTERS.map((_, layer) => <text key={layer} x="50%" y="250" textAnchor="middle" style={{ transitionDelay: `${layer * 130}ms` }}>
      {LETTERS.map((letter, i) => <tspan key={letter} fillOpacity={i === layer ? 1 : 0}>{letter}</tspan>)}
    </text>)}
  </svg>;
}
