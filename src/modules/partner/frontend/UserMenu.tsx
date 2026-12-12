'use client';

import { useRef } from 'react';
import Link from 'next/link';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import styles from './UserMenu.module.css';

// Your name at the foot of the sidebar opens the account menu above it
export default function UserMenu({ name, detail, email, logout }: { name: string; detail: string; email: string; logout: () => Promise<void> }) {
  const menu = useRef<HTMLDivElement>(null);
  const close = () => menu.current?.hidePopover();
  return (
    <>
      <button type="button" popoverTarget="account-menu" className={styles.trigger} aria-label={`Account menu for ${name}`}>
        <span className={styles.avatar} aria-hidden="true">{name.charAt(0)}</span>
        <span className={styles.who}>
          <strong>{name}</strong>
          <small>{detail}</small>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
      </button>
      <div ref={menu} id="account-menu" popover="auto" className={styles.menu}>
        <p>{email}</p>
        <Link href="/partner/profile" onClick={close}><NavIcon name="settings" size={18} /> Settings</Link>
        <Link href="/faq" onClick={close}><NavIcon name="site" size={18} /> Help &amp; FAQ</Link>
        <hr />
        <form action={logout}>
          <button type="submit">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" /></svg>
            Log out
          </button>
        </form>
      </div>
    </>
  );
}
