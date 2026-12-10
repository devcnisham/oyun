'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import BookingInvite from './BookingInvite';
import BookingPassMark from './BookingPassMark';
import BackButton from '@/modules/web/frontend/BackButton';
import { getBookingSummaries, type BookingSummary } from '@/modules/web/backend/booking-actions';
import { addMyBookingIds, getMyBookingIds } from '@/modules/web/frontend/hooks/device';
import styles from '@/modules/web/frontend/main/bookings/MyBookings.module.css';
import { upcomingBookings } from '@/modules/web/lib/booking-timing';
import { rupees } from '@/modules/shared/lib/format';
import { halfNote } from '@/modules/shared/lib/pricing';

const STATUS: Record<BookingSummary['status'], string> = {
  confirmed: 'Confirmed',
  checked_in: 'Played',
  no_show: 'No-show',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

function prettyDate(date: string) {
  return new Date(`${date}T00:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

export default function MyBookings({ newIds }: { newIds: string[] }) {
  const [bookings, setBookings] = useState<BookingSummary[] | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    if (newIds.length) addMyBookingIds(newIds);
    getBookingSummaries(getMyBookingIds())
      .then(result => { if (active) { setNow(Date.now()); setBookings(result); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [newIds, attempt]);

  const upcoming = upcomingBookings(bookings ?? [], now);
  const past = (bookings ?? []).filter((b) => !upcoming.includes(b)).reverse();
  const search = query.trim().toLowerCase();
  const shown = (tab === 'upcoming' ? upcoming : past).filter(booking =>
    [booking.turfName, booking.area, prettyDate(booking.date), STATUS[booking.status]]
      .some(value => value.toLowerCase().includes(search))
  );
  const next = upcoming[0];
  const featured = tab === 'upcoming' && shown.includes(next) ? next : undefined;
  const remaining = shown.filter(booking => booking !== featured);
  const repeat = tab === 'upcoming' && !search ? (next ?? past[0]) : undefined;

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <BackButton className={styles.iconButton}><span aria-hidden="true">‹</span></BackButton>
        <h1>My Games</h1>
        <button type="button" className={styles.iconButton} aria-label={searchOpen ? 'Close game search' : 'Search games'}
          aria-expanded={searchOpen} aria-controls="my-games-search" onClick={() => { setSearchOpen(!searchOpen); setQuery(''); }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" strokeLinecap="round" /></svg>
        </button>
      </header>

      <section className={styles.hero} aria-labelledby="game-day-title">
        <span className={styles.wordmark} aria-hidden="true">OYUN</span>
        <h2 id="game-day-title">Your game day</h2>
        <p>Everything you need to show up and play.</p>
      </section>

      <div id="my-games-search" hidden={!searchOpen}>
        {searchOpen && <label className={styles.search}>
          <span className="sr-only">Search by venue, area, date, or status</span>
          <input type="search" placeholder="Search games" value={query} onChange={event => setQuery(event.target.value)} autoFocus />
        </label>}
      </div>

      {newIds.length > 0 && (
        <div className={styles.banner} role="status">
          {newIds.length} slot{newIds.length === 1 ? '' : 's'} booked! Show the QR code at the venue to check in.
        </div>
      )}

      <div className={styles.tabs} role="group" aria-label="Game history">
        <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
          Upcoming {upcoming.length > 0 && <span>({upcoming.length})</span>}
        </button>
        <button type="button" aria-pressed={tab === 'past'} onClick={() => setTab('past')}>Past</button>
      </div>

      {failed ? (
        <section className={styles.noResults}><p role="alert">Could not load your bookings.</p>
          <button type="button" className={styles.cta} onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</button>
        </section>
      ) : bookings === null ? (
        <div className={styles.list} aria-busy="true" aria-label="Loading games">
          <div className={styles.skeleton} />
        </div>
      ) : bookings.length === 0 ? (
        <section className={styles.empty}>
          <div className={styles.emptyArtwork} aria-hidden="true">
            <Image src="/my-games/empty-state-reference.jpg" alt="" width={743} height={1600} unoptimized />
          </div>
          <div className={styles.emptyContent}>
            <h2>Your next game starts here</h2>
            <div className={styles.emptyActions}>
              <Link href="/arenas" className={styles.cta}>Book a venue</Link>
              <Link href="/matches" className={styles.secondary}>Join a game</Link>
            </div>
          </div>
        </section>
      ) : shown.length === 0 ? (
        <section className={styles.noResults}>
          <h2>{search ? 'No matching games' : tab === 'upcoming' ? 'No upcoming games' : 'No past games yet'}</h2>
          {search && <button type="button" className={styles.secondary} onClick={() => setQuery('')}>Clear search</button>}
        </section>
      ) : (
        <div className={styles.list}>
          {featured && <article className={styles.ticket}>
            <header className={styles.ticketHeader}>
              <span className={styles.upNext}>Up next</span>
              <div className={styles.ticketTitle}><BookingPassMark sport={featured.sport} onDark /><h2>{featured.turfName}</h2></div>
            </header>
            <div className={styles.ticketBody}>
              <dl className={styles.ticketFacts}>
                {featured.area && <div><dt>Area</dt><dd>{featured.area}</dd></div>}
                <div><dt>Time</dt><dd>{prettyDate(featured.date)} · {featured.timeLabel}</dd></div>
                {featured.pitch && <div><dt>Court</dt><dd>{halfNote(featured.pitch, featured.halfNames).trim().replace(/^·\s*/, '') || 'Full court'}</dd></div>}
                {featured.due > 0 && <div><dt>Due at venue</dt><dd>{rupees(featured.due)}</dd></div>}
              </dl>
              <div className={styles.ticketActions}>
                <Link href={`/bookings/${featured.id}`} className={styles.cta}>View booking</Link>
                <BookingInvite key={featured.id} venueId={featured.turfId} venueName={featured.turfName}
                  area={featured.area} date={prettyDate(featured.date)} time={featured.timeLabel} />
              </div>
              {featured.destination && <a className={`${styles.directions} ${styles.ticketDirections}`}
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(featured.destination)}`}>Get directions</a>}
            </div>
          </article>}

          {remaining.map(booking => <article key={booking.id} className={styles.card}>
            <BookingPassMark sport={booking.sport} />
            <div className={styles.info}>
              <h2><Link href={`/bookings/${booking.id}`}>{booking.turfName}</Link></h2>
              {booking.area && <p>{booking.area}</p>}
              <p>{prettyDate(booking.date)} · {booking.timeLabel}{halfNote(booking.pitch, booking.halfNames)}</p>
              <p className={styles.meta}>
                <strong className={booking.status === 'confirmed' || booking.status === 'checked_in' ? styles.ok : styles.off}>{STATUS[booking.status]}</strong>
                {booking.due > 0 && booking.status === 'confirmed' && <span>{rupees(booking.due)} at venue</span>}
              </p>
              <div className={styles.cardActions}>
                <Link href={`/bookings/${booking.id}`} className={styles.secondary}>{booking.status === 'checked_in' && !booking.reviewed ? 'Rate your game' : 'View booking'}</Link>
                {tab === 'past' && <Link href={`/arenas/${booking.turfId}`} className={styles.secondary}>Book again</Link>}
                {tab === 'upcoming' && booking.destination && <a className={styles.directions} href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(booking.destination)}`}>Get directions</a>}
              </div>
            </div>
          </article>)}
        </div>
      )}

      {repeat && <section className={styles.routine}>
        <div><h2>Make it a routine</h2><p>Book another game at {repeat.turfName}.</p></div>
        <Link href={`/arenas/${repeat.turfId}`} className={styles.secondary}>Find a slot <span aria-hidden="true">→</span></Link>
      </section>}
    </div>
  );
}
