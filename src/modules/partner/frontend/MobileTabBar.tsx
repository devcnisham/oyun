'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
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
// grouped like the desktop menu, then Settings, help and log out
export default function MobileTabBar({ items, sections, logout }: { items: TabItem[]; sections: TabSection[]; logout: () => Promise<void> }) {
  const pathname = usePathname();
  // the sheet is keyed to the page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const isActive = (href: string) => (href === '/partner' ? pathname === href : pathname.startsWith(href));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenOn(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {open && <button type="button" className={styles.backdrop} aria-label="Close menu" onClick={() => setOpenOn(null)} />}
      {open && (
        <div className={styles.sheet} role="dialog" aria-label="All pages">
          <div className={styles.grab} aria-hidden />
          <div className={styles.groups}>
            {sections.map((section) => (
              <section key={section.href} className={styles.group}>
                <Link href={section.href} className={`${styles.groupMain} ${isActive(section.href) ? styles.active : ''}`}>
                  <NavIcon name={section.icon} size={20} />
                  <span>{section.label}</span>
                </Link>
                {section.children && section.children.length > 0 && (
                  <div className={styles.subs}>
                    {section.children.map((child) => (
                      <Link key={child.href} href={child.href} className={`${styles.sub} ${isActive(child.href) ? styles.active : ''}`}>{child.label}</Link>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
          <div className={styles.account}>
            <Link href="/partner/profile" className={styles.accountLink}><NavIcon name="settings" size={18} /> Settings</Link>
            <Link href="/faq" className={styles.accountLink}><NavIcon name="site" size={18} /> Help &amp; FAQ</Link>
            <form action={logout}>
              <button type="submit" className={styles.accountLink}>Log out</button>
            </form>
          </div>
        </div>
      )}
      <nav className={`${styles.bar} noPrint`} aria-label="Main">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className={`${styles.tab} ${isActive(item.href) ? styles.active : ''}`} aria-current={isActive(item.href) ? 'page' : undefined}>
            <NavIcon name={item.icon} size={22} />
            <span>{item.label}</span>
          </Link>
        ))}
        <button type="button" className={`${styles.tab} ${open ? styles.active : ''}`} aria-expanded={open} onClick={() => setOpenOn(open ? null : pathname)}>
          <NavIcon name="menu" size={22} />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
