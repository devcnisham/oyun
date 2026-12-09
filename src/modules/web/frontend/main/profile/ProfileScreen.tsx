'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { canOptimize } from '@/modules/shared/backend/images';
import { upcomingBookings } from '@/modules/web/lib/booking-timing';
import { getBookingSummaries, type BookingSummary } from '@/modules/web/backend/booking-actions';
import { useFavourites } from '@/modules/web/frontend/hooks/favourites';
import { getMyBookingIds, getProfile, saveProfile, signOutDevice } from '@/modules/web/frontend/hooks/device';
import { openConsentSettings } from '@/modules/web/frontend/consent/consent';
import { clerkEnabled } from '@/modules/shared/lib/clerk';
import AccountCard from '@/modules/web/frontend/main/profile/AccountCard';
import ProfileIcon from '@/modules/web/frontend/main/profile/ProfileIcon';
import ProfileMenu from '@/modules/web/frontend/main/profile/ProfileMenu';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

export default function ProfileScreen({ supportEmail, walletBalance, offerCount, accountName, crewEnabled }: { supportEmail: string; walletBalance: number | null; offerCount: number; accountName?: string; crewEnabled: boolean }) {
  const { ids } = useFavourites();
  const [bookingLoadFailed, setBookingLoadFailed] = useState(false);
  const [games, setGames] = useState<number | null>(null);
  const [nextBooking, setNextBooking] = useState<BookingSummary>();
  useEffect(() => {
    let active = true;
    getBookingSummaries(getMyBookingIds()).then(bookings => {
      if (!active) return;
      setGames(bookings.filter(booking => booking.status === 'checked_in').length);
      setNextBooking(upcomingBookings(bookings, Date.now())[0]);
    }).catch(() => { if (active) setBookingLoadFailed(true); });
    return () => { active = false; };
  }, []);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const p = getProfile();
    queueMicrotask(() => {
      setName(p.name);
      setPhone(p.phone);
      setLoaded(true);
    });
  }, []);

  const signedIn = Boolean(name.trim() || phone);

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    const n = draftName.trim();
    if (n.length < 2) return setError('Enter at least 2 letters.');
    saveProfile({ name: n, phone });
    setName(n);
    setEditing(false);
    setError('');
  };

  return (
    <div className={`container ${styles.page} ${styles.passportPage}`}>
      <header className={styles.passportHeader}>
        <span aria-hidden="true">OYUN</span>
        <h1>Player Passport</h1>
        <Link href="/settings" className={styles.passportSettings} aria-label="Settings"><ProfileIcon name="gear" /></Link>
      </header>

      <div className={styles.groups}>
          {clerkEnabled ? (
            <AccountCard accountName={accountName} />
          ) : !loaded ? (
            <div className={`${styles.card} ${styles.passportIdentity}`} aria-busy="true" style={{ minHeight: 160 }} />
          ) : signedIn ? (
            <section className={`${styles.card} ${styles.passportIdentity}`}>
              <div className={styles.who}>
                <div className={styles.avatar} aria-hidden>{name.trim().charAt(0).toUpperCase() || 'P'}</div>
                <div className={styles.whoText}>
                  <h2>{name.trim() || 'Player'}</h2>
                  {phone && <span>+91 {phone.replace(/(\d{5})(\d{5})/, '$1 $2')}</span>}
                </div>
              </div>

              {editing ? (
                <form className={styles.editForm} onSubmit={saveName}>
                  <label htmlFor="profile-name">Name</label>
                  <input id="profile-name" className={styles.input} value={draftName} onChange={(e) => setDraftName(e.target.value)} maxLength={80} autoComplete="name" autoFocus />
                  {error && <p className={styles.error} role="alert">{error}</p>}
                  <div className={styles.editActions}>
                    <button type="button" className={styles.ghostBtn} onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
                    <button type="submit" className={styles.primaryBtn}>Save</button>
                  </div>
                </form>
              ) : (
                <div className={styles.cardActions}>
                  <button type="button" className={styles.ghostBtn} onClick={() => { setDraftName(name); setEditing(true); }}>
                    <ProfileIcon name="user" />Edit name
                  </button>
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={() => {
                      signOutDevice();
                      setName('');
                      setPhone('');
                      setEditing(false);
                    }}
                  >
                    <ProfileIcon name="logout" />Sign out
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className={`${styles.card} ${styles.signInCard} ${styles.passportIdentity}`}>
              <div className={styles.signInIcon} aria-hidden><ProfileIcon name="user" /></div>
              <h2>Sign in to OYUN</h2>
              <div className={styles.authRow}>
                <Link href="/login?redirect_url=/profile" className={styles.primaryBtn}>Sign in</Link>
                <Link href="/signup?redirect_url=/profile" className={styles.ghostBtn}>Create account</Link>
              </div>
            </section>
          )}
        <div className={styles.passportStats} aria-label="Player history">
          <Link href="/bookings"><ProfileIcon name="pitch" /><div><strong>{games ?? '—'}</strong><span>Games played</span></div></Link>
          <Link href="/saved"><ProfileIcon name="heart" /><div><strong>{ids.length}</strong><span>Saved venues</span></div></Link>
          <Link href="/offers"><ProfileIcon name="ticket" /><div><strong>{offerCount}</strong><span>Offers</span></div></Link>
        </div>

        <section aria-labelledby="passport-next" className={styles.passportSection}>
          <h2 id="passport-next">Your next game</h2>
          {nextBooking ? <div className={`${styles.card} ${styles.passportGame}`}>
            <div className={styles.passportVenuePhoto}>
              <Image src={nextBooking.image} alt="" fill sizes="(max-width: 480px) 96px, 156px" unoptimized={!canOptimize(nextBooking.image)} />
            </div>
            <div>
              <h3>{nextBooking.turfName}</h3>
              {nextBooking.area && <p>{nextBooking.area}</p>}
              <p><time dateTime={nextBooking.date}>{new Date(nextBooking.startsAt).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}</time> · {nextBooking.timeLabel}</p>
              <Link className={styles.primaryBtn} href={`/bookings/${nextBooking.id}`}>View booking</Link>
            </div>
          </div> : bookingLoadFailed ? <div className={`${styles.card} ${styles.passportRow}`}>
            <span>Could not load your next booking.</span>
            <Link className={styles.ghostBtn} href="/bookings">My bookings</Link>
          </div> : games !== null ? <div className={`${styles.card} ${styles.passportRow}`}>
            <span>No upcoming bookings</span>
            <Link className={styles.ghostBtn} href="/arenas">Find a venue</Link>
          </div> : <div className={styles.card} aria-busy="true">Checking your bookings…</div>}
        </section>

        {crewEnabled && <section aria-labelledby="passport-crew" className={styles.passportSection}>
          <h2 id="passport-crew">My Crew</h2>
          <Link className={`${styles.card} ${styles.passportRow} ${styles.passportLink}`} href="/profile/crews">
            <ProfileIcon name="user" /><strong>Open My Crew</strong><span aria-hidden="true">›</span>
          </Link>
        </section>}
          <Link href="/membership" className={styles.wallet}><span>Wallet balance<strong>{walletBalance === null ? 'Sign in' : `₹${walletBalance.toLocaleString('en-IN')}`}</strong></span><ProfileIcon name="ticket" /></Link>
          <div className={styles.shortcuts}>
            <Link href="/matches"><ProfileIcon name="user" /><b>Play together</b></Link>
            <Link href="/tournaments"><ProfileIcon name="ticket" /><b>Tournaments</b></Link>
            <Link href="/help"><ProfileIcon name="help" /><b>Help</b></Link>
          </div>
          <ProfileMenu
            title="Help and settings"
            items={[
              { icon: 'help', label: 'Help center', note: 'Answers to common questions', href: '/help' },
              { icon: 'gear', label: 'Settings', note: 'Your preferences', href: '/settings' },
              { icon: 'mail', label: 'Contact support', note: supportEmail, href: `mailto:${supportEmail}`, external: true },
              { icon: 'shield', label: 'Cookie settings', note: 'Choose what we may use', onClick: openConsentSettings },
            ]}
          />
          <ProfileMenu
            title="Venue owners"
            items={[
              { icon: 'briefcase', label: 'List your venue', note: 'Get more bookings', href: '/list-turf' },
              { icon: 'key', label: 'Partner login', note: 'Manage your venue', href: '/partner/login', external: true },
            ]}
          />
          <p className={styles.legal}>
            <Link href="/terms">Terms</Link>
            <span aria-hidden>·</span>
            <Link href="/privacy">Privacy</Link>
          </p>
      </div>
    </div>
  );
}
