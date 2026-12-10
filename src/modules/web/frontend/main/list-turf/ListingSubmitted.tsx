import { ConfirmationMark } from '@/modules/shared/frontend/OyunMotion';
import type { ListingForm } from '@/modules/web/frontend/main/list-turf/listing-options';
import styles from '@/app/(main)/lets-partner/page.module.css';

interface ListingSubmittedProps {
  form: ListingForm;
  refId: string;
  onAnother: () => void;
}

/** Confirmation shown after a turf application is sent. */
export default function ListingSubmitted({ form, refId, onAnother }: ListingSubmittedProps) {
  return (
    <div className={styles.page} data-partner-page>
      <div className={styles.successPage}>
        <div className={styles.successIcon}><ConfirmationMark /></div>
        <h1 className={styles.successTitle}>Application Submitted!</h1>
        <p className={styles.successDesc}>
          Thank you, <strong>{form.ownerName}</strong>! We&apos;ve received your listing for <strong>{form.turfName}</strong>.
          Our team will review it and get back to you at <strong>{form.ownerPhone}</strong> about the next steps.
        </p>
        <div className={styles.successRef}>Reference: SA-{refId}</div>
        <button className="btn btn--primary btn--lg" onClick={onAnother}>
          Submit Another Venue
        </button>
      </div>
    </div>
  );
}
