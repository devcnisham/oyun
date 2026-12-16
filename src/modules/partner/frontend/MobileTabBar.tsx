'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';
import styles from '@/modules/partner/frontend/MobileTabBar.module.css';

export interface TabItem {
  href: string;
  label: string;
  icon: string;
}

// App-style bottom tab bar for phones: the most used pages plus "More", which opens a sheet with every page
export interface TabSection extends TabItem {
  children?: TabItem[];
}

// App-style bottom tab bar for phones: the most used pages plus "More", which opens a sheet with every page
// Settings includes Help and FAQ.
export default function MobileTabBar({ items, sections, logout }: { items: TabItem[]; sections: TabSection[]; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname === href || (href !== '/partner' && pathname.startsWith(href + '/'));

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 769px)');
    const close = () => sheet.current?.close();
    close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [pathname]);

  return (
    <>
      <dialog ref={sheet} className={styles.sheet} aria-label="All pages"
        onClose={() => setOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget || (event.target instanceof Element && event.target.closest('a'))) sheet.current?.close();
        }}>
        <div className={styles.panel}>
          <div className={styles.heading}>
            <h2>Partner menu</h2>
            <button type="button" aria-label="Close menu" onClick={() => sheet.current?.close()}><NavIcon name="close" size={20} /></button>
          </div>
          <div className={styles.links}>
            {sections.flatMap(section => [section, ...(section.children ?? [])]).filter(item => !items.some(tab => tab.href === item.href)).map(item => (
              <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
                <NavIcon name={item.icon} size={25} />
                <span>{item.label}</span>
              </Link>
            ))}
            <Link href="/partner/profile" aria-current={isActive('/partner/profile') ? 'page' : undefined}><NavIcon name="settings" size={25} /><span>Settings</span></Link>
          </div>
          <form action={logout}>
            <button type="submit" className={styles.logout}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5" />
              </svg>
              Log out
            </button>
          </form>
        </div>
      </dialog>
      <nav className={`${styles.bar} noPrint`} aria-label="Main">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className={`${styles.tab} ${isActive(item.href) ? styles.active : ''}`} aria-current={isActive(item.href) ? 'page' : undefined}>
            <NavIcon name={item.icon} size={22} />
            <span>{item.label}</span>
          </Link>
        ))}
        <button type="button" className={`${styles.tab} ${open ? styles.active : ''}`} aria-expanded={open} aria-haspopup="dialog" onClick={() => { sheet.current?.showModal(); setOpen(true); }}>
          <NavIcon name="menu" size={22} />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
