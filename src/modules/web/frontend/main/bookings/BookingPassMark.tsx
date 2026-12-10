import type { ReactNode } from 'react';
import { bookingPassSport } from '@/modules/web/lib/booking-pass-sport';
import styles from './BookingPassMark.module.css';

const marks: Record<NonNullable<ReturnType<typeof bookingPassSport>>, ReactNode> = {
  Football: <>
    <circle cx="16" cy="16" r="11" />
    <path d="m16 11 4.8 3.5-1.8 5.4h-6l-1.8-5.4L16 11Z" fill="currentColor" stroke="none" />
    <path d="M16 11V5m4.8 9.5 5.6-1.8M19 20l3.6 5m-9.6-5-3.6 5m1.8-10.5-5.6-1.8" />
  </>,
  'Box Cricket': <>
    <path d="M8 25V12m4 13V12m4 13V12m-9 0h10" />
    <path d="m17 18 7-7 3 3-7 7-3-3Zm7-7 4-4" />
    <circle cx="21" cy="25" r="2" />
  </>,
  Badminton: <>
    <path d="m12 20-5-9 6-4 6-3 6 5-3 6-7 7m-3-2 2 2a4 4 0 0 1-6 6l-2-2a4 4 0 0 1 6-6Z" />
    <path d="m12 9 3 11m1-14 2 11m4-11-2 9" />
  </>,
  Pickleball: <>
    <path d="m11 20-5 5 2 3 6-6m-3-4-1-3c-1-3 2-8 6-10 2-1 5 1 7 3s4 5 3 7c-2 4-7 7-10 6l-3-1Z" />
    <circle cx="25" cy="23" r="3" /><path d="M25 22h.01m-1 2h.01m2 0h.01" />
  </>,
  Padel: <>
    <path d="m11 20-5 5 2 3 6-6m-3-4-1-3c-1-3 2-8 6-10 2-1 5 1 7 3s4 5 3 7c-2 4-7 7-10 6l-3-1Z" />
    <path d="M16 10h.01m4 0h.01m-6 4h.01m4 0h.01m4 0h.01m-6 4h.01" />
  </>,
};

const courtMark = <><rect x="4" y="8" width="24" height="16" rx="3" /><path d="M16 8v16M4 13h4v6H4m24-6h-4v6h4" /><circle cx="16" cy="16" r="3" /></>;

export default function BookingPassMark({ sport, onDark = false }: { sport?: ReturnType<typeof bookingPassSport>; onDark?: boolean }) {
  return <span className={`${styles.mark} ${onDark ? styles.onDark : ''}`} role="img" aria-label={sport ? `${sport} pass` : 'Sports venue pass'}>
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {sport ? marks[sport] : courtMark}
    </svg>
  </span>;
}
