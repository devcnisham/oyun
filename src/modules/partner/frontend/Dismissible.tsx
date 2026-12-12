'use client';

import { useSyncExternalStore } from 'react';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import styles from './Dismissible.module.css';

const EVENT = 'oyun-dismissed';
const subscribe = (notify: () => void) => {
  window.addEventListener('storage', notify);
  window.addEventListener(EVENT, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(EVENT, notify);
  };
};

// A card with a close button. Once closed it stays closed on this device.
export default function Dismissible({ storageKey, label, className, children }: { storageKey: string; label: string; className?: string; children: React.ReactNode }) {
  const closed = useSyncExternalStore(subscribe, () => localStorage.getItem(storageKey) === '1', () => false);
  if (closed) return null;
  return (
    <div className={`${styles.wrap} ${className ?? ''}`}>
      {children}
      <button
        type="button"
        className={styles.close}
        aria-label={label}
        onClick={() => {
          localStorage.setItem(storageKey, '1');
          window.dispatchEvent(new Event(EVENT));
        }}
      >
        <NavIcon name="close" size={20} />
      </button>
    </div>
  );
}
