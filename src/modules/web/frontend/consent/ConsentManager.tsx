'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { CONSENT_EVENT, readConsent, writeConsent, type Consent } from '@/modules/web/frontend/consent/consent';
import { adsEnabled } from '@/modules/shared/backend/ads';
import styles from '@/modules/web/frontend/consent/ConsentManager.module.css';

const ConsentAnalytics = dynamic(() => import('@/modules/web/frontend/consent/ConsentAnalytics'));

/*
 * Cookie banner + analytics. Nothing optional loads until the visitor picks "Accept all":
 * then Vercel Web Analytics, Speed Insights (Core Web Vitals) and, if NEXT_PUBLIC_GA_ID is set, Google Analytics 4.
 */
export default function ConsentManager() {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? '/';
  const privateArea = pathname.startsWith('/admin') || pathname.startsWith('/partner');

  useEffect(() => {
    const saved = readConsent();
    queueMicrotask(() => {
      setConsent(saved);
      setOpen(saved === null);
    });
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail === 'open') setOpen(true);
      else {
        setConsent(detail as Consent);
        setOpen(false);
      }
    };
    window.addEventListener(CONSENT_EVENT, onEvent);
    return () => window.removeEventListener(CONSENT_EVENT, onEvent);
  }, []);

  const analytics = consent === 'all' && !privateArea;
  // The popup covers the page, so it stays away from the policy pages it links to. Nothing optional loads meanwhile.
  const visible = open && !privateArea && pathname !== '/privacy' && pathname !== '/terms';
  const card = useRef<HTMLDivElement>(null);

  // Modal behaviour: move focus into the popup and keep Tab inside it until a choice is made.
  useEffect(() => {
    if (!visible) return;
    card.current?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !card.current) return;
      const items = card.current.querySelectorAll<HTMLElement>('a[href], button');
      const first = items[0];
      const last = items[items.length - 1];
      const inside = card.current.contains(document.activeElement) && document.activeElement !== card.current;
      if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => document.removeEventListener('keydown', trap);
  }, [visible]);

  return (
    <>
      {analytics && <ConsentAnalytics />}

      {visible && (
        <div className={styles.banner} role="dialog" aria-modal="true" aria-live="polite" aria-label="Cookie preferences">
          <div className={styles.inner} ref={card} tabIndex={-1}>
            <p>
              We use essential cookies to hold your slots and keep you signed in. With your OK we also use analytics to see what works and make OYUN faster{adsEnabled() ? ', and Google may use cookies to show ads' : ''}.{' '}
              <Link href="/privacy" prefetch={false}>Privacy policy</Link>
            </p>
            <div className={styles.actions}>
              <button className={styles.secondary} onClick={() => writeConsent('essential')}>Essential only</button>
              <button className={styles.primary} onClick={() => writeConsent('all')}>Accept all</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
