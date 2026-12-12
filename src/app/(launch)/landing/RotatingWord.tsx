'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './venue-names.module.css';

const HOLD_MS = 2600;
const LETTER_STAGGER_MS = 40;
const EXIT_MS = 420; // the new word starts once the old one has gone

/** One headline word that flips through alternatives, letter by letter. The first word is what search engines and screen readers get. */
export default function RotatingWord({ words }: { words: string[] }) {
  const [step, setStep] = useState(0);
  const [width, setWidth] = useState<number>();
  const items = useRef<(HTMLSpanElement | null)[]>([]);
  const current = step % words.length;
  const previous = step > 0 ? (step - 1) % words.length : -1;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 768px)').matches) return;
    const timer = setInterval(() => setStep(s => s + 1), HOLD_MS);
    return () => clearInterval(timer);
  }, []);

  // Size the slot to the word on show, so the line stays centred.
  useEffect(() => {
    const measure = () => setWidth(items.current[current]?.offsetWidth);
    measure();
    document.fonts.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [current]);

  return <>
    {/* Screen readers get the first word, steady. The animated copies are decoration to them. */}
    <span className="sr-only">{words[0]}</span>
    <span className={styles.rotator} style={{ width }} aria-hidden="true">
    {words.map((word, i) => {
      const state = i === current ? (step > 0 ? styles.letterIn : '') : i === previous ? styles.letterOut : styles.letterWaiting;
      return <span key={word} ref={el => { items.current[i] = el; }} className={`${styles.rotatorWord} ${state}`}>
        {[...word].map((letter, n) => <span key={n} style={{ animationDelay: `${i === current ? EXIT_MS + n * LETTER_STAGGER_MS : n * (LETTER_STAGGER_MS / 2)}ms` }}>{letter}</span>)}
      </span>;
    })}
    </span>
  </>;
}
