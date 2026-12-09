'use client';

import { useHydratedPathname } from './hooks/useHydratedPathname';
import BackButton from '@/modules/web/frontend/BackButton';
import FloatingSearch from '@/modules/web/frontend/FloatingSearch';
import styles from '@/modules/web/frontend/AppBar.module.css';

const TITLES: [string, string][] = [
  ['/bookings', 'Bookings'],
  ['/profile', 'Profile'],
  ['/saved', 'Saved'],
  ['/settings', 'Settings'],
  ['/help', 'Help'],
  ['/faq', 'FAQ'],
  ['/matches', 'Play together'],
  ['/tournaments', 'Tournaments'],
  ['/sports', 'Sports'],
  ['/offers', 'Offers'],
  ['/events', 'Events'],
  ['/guides', 'Guides'],
  ['/membership', 'Account'],
  ['/list-turf', 'List your venue'],
  ['/turfs', 'Venues'],
  ['/courts', 'Courts'],
  ['/curated', 'Collections'],
];

// Phone-only top bar for inner pages: back, page title, search. Replaces the website header on phones.
export default function AppBar() {
  const path = useHydratedPathname() ?? '/';
  // Home draws its own header; the venue page has its own floating controls
  if (path === '/bookings' || path === '/profile' || path === '/' || path === '/m' || path === '/booking' || ['/blog', '/news', '/events', '/about'].includes(path) || path === '/arenas' || path.startsWith('/arenas/')) return null;
  const title = TITLES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? 'OYUN';
  // Top-level tabs have nothing to go back to
  return (
    <div className={styles.bar} data-app-bar>
      <BackButton className={styles.back} ariaLabel="Back"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg></BackButton>
      <p className={styles.title}>{title}</p>
      <div className={styles.tools}>
        {path !== '/profile' && <FloatingSearch className={styles.search} />}
      </div>
    </div>
  );
}
