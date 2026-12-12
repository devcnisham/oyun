'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavIcon from '@/modules/shared/frontend/dash/NavIcon';

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  children?: NavItem[];
}

interface NavLinksProps {
  items: NavItem[];
  linkClass: string;
  activeClass: string;
  iconClass: string;
  exact?: string; // href that should only match exactly (the dashboard root)
  subClass?: string; // wraps the sub-pages, shown while you are in their section
}

export default function NavLinks({ items, linkClass, activeClass, iconClass, exact, subClass }: NavLinksProps) {
  const pathname = usePathname();
  const root = exact ?? items[0]?.href;
  const isActive = (href: string) => (href === root ? pathname === href : pathname.startsWith(href));
  // A section opens when you go into it and stays open until you click it again
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [seen, setSeen] = useState('');
  if (seen !== pathname) {
    setSeen(pathname);
    const here = items.find((i) => i.children?.length && [i, ...i.children].some((c) => isActive(c.href)));
    if (here) setOpened((o) => ({ ...o, [here.href]: true }));
  }
  const press = (e: React.MouseEvent, href: string, open: boolean) => {
    // The arrow, or the page you are already on, opens and closes; anything else takes you there
    if ((e.target as Element).closest('[data-chevron]') || pathname === href) {
      e.preventDefault();
      setOpened((o) => ({ ...o, [href]: !open }));
    } else {
      setOpened((o) => ({ ...o, [href]: true }));
    }
  };
  // `open` is only given for pages with sub-pages: they get a > that turns down when the list shows
  const link = (item: NavItem, active: boolean, open?: boolean) => (
    <Link key={item.href} href={item.href} title={item.label} aria-current={isActive(item.href) ? 'page' : undefined} aria-expanded={open} onClick={open === undefined ? undefined : (e) => press(e, item.href, open)} className={`${linkClass} ${active ? activeClass : ''}`}>
      <NavIcon name={item.icon} className={iconClass} /> {item.label}
      {open !== undefined && (
        <svg data-chevron data-open={open} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      )}
    </Link>
  );
  return (
    <>
      {items.map((item) => {
        const children = item.children ?? [];
        if (!children.length) return link(item, isActive(item.href));
        const open = opened[item.href] ?? false;
        return (
          <Fragment key={item.href}>
            {link(item, isActive(item.href), open)}
            {open && <div className={subClass}>{children.map((c) => link(c, isActive(c.href)))}</div>}
          </Fragment>
        );
      })}
    </>
  );
}
