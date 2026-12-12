'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Dismissible from './Dismissible';
import styles from './SetupReminder.module.css';

// A notification-style reminder on Home while a venue still has setup to do. It lives outside the page so it can sit in the corner.
export default function SetupReminder({ storageKey, done, total, next }: { storageKey: string; done: number; total: number; next: { label: string; href?: string } }) {
  if (usePathname() !== '/partner') return null;
  return (
    <Dismissible storageKey={storageKey} label="Close this reminder" className={styles.card}>
      <aside aria-label="Get your venue ready">
        <div>
          <strong>Get your venue ready</strong>
          <span>{done} of {total} done{next.href ? ` · Next: ${next.label}` : ''}</span>
        </div>
        {next.href && <Link href={next.href}>Open</Link>}
      </aside>
    </Dismissible>
  );
}
