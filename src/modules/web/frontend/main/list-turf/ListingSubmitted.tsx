'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ConfirmationMark } from '@/modules/shared/frontend/OyunMotion';
import type { ListingForm } from '@/modules/web/frontend/main/list-turf/listing-options';
import styles from '@/app/(main)/lets-partner/page.module.css';

interface ListingSubmittedProps {
  form: ListingForm;
  refId: string;
  onAnother: () => void;
}

/** Confirmation shown after a venue application is sent. */
export default function ListingSubmitted({ form, refId, onAnother }: ListingSubmittedProps) {
  const title = useRef<HTMLHeadingElement>(null);
  // It replaces the whole page, so start at the top and let screen readers hear it
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    title.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={styles.page} data-partner-page>
      <div className={styles.successPage}>
        <div className={styles.successIcon}><ConfirmationMark /></div>
        <h1 ref={title} tabIndex={-1} className={styles.successTitle}>We have your application</h1>
        <p className={styles.successDesc}>
          Thank you, <strong>{form.ownerName}</strong>. We&apos;ve received your listing for <strong>{form.turfName}</strong>.
          Our team will contact you on <strong>{form.ownerPhone}</strong> within 24 to 48 hours. If it is approved, we will give you a login for <strong>{form.ownerEmail}</strong>.
        </p>
        <div className={styles.successRef}>Reference: PA-{refId}</div>
        <p className={styles.successNote}>Save this reference. We do not send a confirmation email. Any questions? <Link href="/help">Contact us</Link></p>
        <button className="btn btn--primary btn--lg" onClick={onAnother}>Add another venue</button>
      </div>
    </div>
  );
}
