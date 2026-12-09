'use client';

import { createPortal } from 'react-dom';
import { useDialogFocus } from '@/modules/web/frontend/hooks/use-dialog-focus';
import gate from '@/modules/web/frontend/SignInGate.module.css';
import styles from '@/modules/web/frontend/EntryLoginPrompt.module.css';

// Shown when a player taps Book or Checkout at a venue that is not officially listed yet
export default function ComingSoonDialog({ venue, onClose }: { venue: string; onClose: () => void }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  return createPortal(
    <div className={gate.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={gate.sheet} role="dialog" aria-modal="true" aria-labelledby="coming-soon-title">
        <button type="button" className={gate.close} onClick={onClose} aria-label="Close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        <h2 id="coming-soon-title">Not yet listed</h2>
        <p className={gate.sub}>{venue} is not officially listed on OYUN yet, so online booking is coming soon. You can keep browsing other venues.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
