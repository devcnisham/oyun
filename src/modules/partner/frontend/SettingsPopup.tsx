'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import styles from './SettingsPopup.module.css';

export default function SettingsPopup({ path, children }: { path: string; children: React.ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  // The slot keeps its last page after you move on, so only show it on its own address
  const open = usePathname() === path;

  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
  }, [open]);

  if (!open) return null;
  return (
    <dialog ref={ref} className={styles.popup} aria-label="Settings" onClose={() => router.back()} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className={styles.body}>
        <button type="button" className={styles.close} onClick={() => ref.current?.close()} aria-label="Close settings">
          <NavIcon name="close" size={18} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
