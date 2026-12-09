import { connection } from 'next/server';
import Link from 'next/link';
import Image from 'next/image';
import { canOptimize } from '@/modules/shared/backend/images';
import { bookingsByIds, getDb } from '@/modules/shared/database/store';
import { istNow } from '@/modules/shared/lib/time';
import { bookingWindow } from '@/modules/web/lib/booking-timing';
import { crewRequestTime, crewsPath, requireCrew } from '@/modules/web/backend/crew-access';
import { linkCrewBooking, planCrewGame, respondToCrewGame } from '@/modules/web/backend/crew-actions';
import crewStyles from '@/modules/web/frontend/main/profile/Crew.module.css';
import { countCrewRsvps, crewMemberSummaries, crewResponsesByGame } from '@/modules/web/lib/crew-rsvp';
import { CrewLive, CrewMemberCount, CrewMemberAvatars, CrewMemberList, CrewRsvpTotals } from '@/modules/web/frontend/main/profile/CrewLive';
import CrewInvite from '@/modules/web/frontend/main/profile/CrewInvite';
import styles from '@/modules/web/frontend/main/profile/Account.module.css';

const responses = [
  { value: 'in', label: 'In' }, { value: 'maybe', label: 'Maybe' }, { value: 'out', label: 'Out' },
];

const gameTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

const errors: Record<string, string> = {
  plan: 'Choose an active venue that offers your sport and enter a future time and valid duration.',
  booking: 'This booking could not be linked. Check that it is confirmed and matches the venue and time.',
  rsvp: 'Your response could not be saved. This game may have ended.',
};

export default async function CrewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ repeat?: string; error?: string }>;
}) {
  await connection(); // Account pages are rendered per request, never prebuilt.
  const { id } = await params;
  const { repeat, error } = await searchParams;
  const { db, crew, captain, accountId } = await requireCrew(id);
  const [membersResult, gamesResult, rsvpsResult, store] = await Promise.all([
    db.from('player_crew_members').select('account_id,display_name').eq('crew_id', id).order('display_name').order('account_id'),
    db.from('player_crew_games').select('id,sport,venue_id,starts_at,ends_at,booking_id').eq('crew_id', id).order('starts_at', { ascending: false }),
    db.from('player_crew_rsvps').select('game_id,account_id,response').eq('crew_id', id),
    getDb(),
  ]);
  if (membersResult.error) throw membersResult.error;
  if (gamesResult.error) throw gamesResult.error;
  if (rsvpsResult.error) throw rsvpsResult.error;

  const members = membersResult.data;
  const games = gamesResult.data;
  const rsvps = rsvpsResult.data;
  const linkedIds = games.flatMap(game => game.booking_id ? [String(game.booking_id)] : []);
  const linkedBookings = linkedIds.length ? await bookingsByIds(store, linkedIds) : [];
  const now = crewRequestTime();
  const starts = (value: string) => Date.parse(value);
  const activeGames = games.filter(game => starts(game.ends_at) > now).reverse();
  const pastGames = games.filter(game => starts(game.ends_at) <= now);
  const source = captain && repeat ? games.find(game => game.id === repeat) : undefined;
  const draft = source ? istNow(new Date(starts(source.starts_at) + 7 * 86_400_000)) : undefined;
  const draftTime = draft ? [draft.hour, draft.minute].map(part => String(part).padStart(2, '0')).join(':') : undefined;
  const venues = store.turfs.filter(venue => venue.status === 'active');
  const sports = [...new Set(venues.flatMap(venue => venue.sports))].sort();

  return <CrewLive key={id} crewId={id} enabled={captain}>
    <div className={crewStyles.crewPage}>
    <div className={crewStyles.topBar}>
      <Link href={crewsPath} aria-label="Back to My Crew">‹</Link>
      <strong>My Crew</strong>
    </div>
    <header className={crewStyles.hero}>
      <span className={crewStyles.pitch} aria-hidden="true" />
      <div className={crewStyles.heroIdentity}>
        <span className={crewStyles.wordmark}>OYUN</span>
        <h1>{crew.name}</h1>
        <CrewMemberCount initial={members.length} captain={captain} />
      </div>
      <div className={crewStyles.heroActions}>
        <CrewMemberAvatars initial={crewMemberSummaries(members, crew.captain_id)} />
        {captain && <CrewInvite id={id} />}
      </div>
    </header>
    {error && Object.hasOwn(errors, error) && <p className={styles.error} role="alert">{errors[error]}</p>}
    <nav className={crewStyles.sectionLinks} aria-label="Crew sections">
      <a href="#games">Games</a>
      <a href="#members">Members</a>
      {captain && <a href="#plan">Plan a game</a>}
    </nav>
    <div className={crewStyles.columns}>
    <section className={`${styles.groups} ${crewStyles.section}`} id="games" aria-labelledby="crew-games">
      <h2 id="crew-games" className={crewStyles.sectionHeading}>{activeGames.length ? 'Next crew game' : 'Games'}</h2>
      {!games.length && <p>No games planned yet.</p>}
      {[...activeGames, ...pastGames].map(game => {
        const active = starts(game.ends_at) > now;
        const venue = store.turfs.find(turf => turf.id === game.venue_id);
        const booking = linkedBookings.find(item => item.id === game.booking_id);
        const window = booking && bookingWindow(booking);
        const needsSlot = !game.booking_id || booking?.status === 'cancelled' || booking?.status === 'refunded'
          || (window && (window.startsAt !== starts(game.starts_at) || window.endsAt !== starts(game.ends_at) || booking.turfId !== game.venue_id));
        const votes = rsvps.filter(vote => vote.game_id === game.id);
        const selected = votes.find(vote => vote.account_id === accountId)?.response;
        const eligible = captain && active && needsSlot ? store.bookings.filter(item => {
          if (item.accountId !== accountId || item.status !== 'confirmed' || item.turfId !== game.venue_id || linkedIds.includes(item.id)) return false;
          const window = bookingWindow(item);
          return window.startsAt === starts(game.starts_at) && window.endsAt === starts(game.ends_at);
        }) : [];
        return <article key={game.id} className={`${styles.card} ${crewStyles.gameCard}`}>
          <header className={crewStyles.gameHeader}>
            {venue?.images[0] && <div className={crewStyles.gamePhoto}>
              <Image src={venue.images[0]} alt="" fill sizes="(max-width: 480px) 140px, 180px" unoptimized={!canOptimize(venue.images[0])} />
            </div>}
            <div className={crewStyles.gameDetails}>
              <h3>{game.sport}</h3>
              <p>{venue ? [venue.name, venue.area].filter(Boolean).join(' · ') : 'Venue unavailable'}</p>
              <p className={crewStyles.muted}>{gameTime.formatRange(starts(game.starts_at), starts(game.ends_at))} IST</p>
              <span className={`${crewStyles.badge} ${needsSlot ? crewStyles.planning : ''}`}>{needsSlot ? 'Planning · Venue not booked' : booking ? 'Venue booked' : 'Booking status unavailable'}</span>
            </div>
          </header>
          <CrewRsvpTotals gameId={game.id} initial={countCrewRsvps(votes, members.length)} />
          {active && <form className={styles.editForm} action={respondToCrewGame.bind(null, id, game.id)}>
            <p>Are you playing?</p>
            <div className={crewStyles.rsvp} role="group" aria-label="Your RSVP">
              {responses.map(response => <button key={response.value} name="response" value={response.value}
                aria-pressed={selected === response.value} className={styles.ghostBtn}>{response.label}</button>)}
            </div>
          </form>}
          {captain && <div className={crewStyles.gameActions}>
            {active && needsSlot && venue?.status === 'active' && <Link className={styles.primaryBtn} href={`/arenas/${venue.id}?date=${istNow(new Date(game.starts_at)).date}`}>Find &amp; book a slot</Link>}
            <Link className={crewStyles.repeat} href={`?repeat=${game.id}#plan`}>Plan next game</Link>
          </div>}
          {eligible.length > 0 && <form className={styles.editForm} action={linkCrewBooking.bind(null, id, game.id)}>
            <label htmlFor={`booking-${game.id}`}>Confirmed reservation</label>
            <select className={styles.input} id={`booking-${game.id}`} name="booking" required>
              {eligible.map(item => <option key={item.id} value={item.id}>{item.timeLabel} · {item.code}</option>)}
            </select>
            <div className={styles.editActions}><button className={styles.primaryBtn}>Link booking</button></div>
          </form>}
        </article>;
      })}
    </section>
    <div className={styles.groups}>
    <section className={`${styles.card} ${crewStyles.section}`} id="members">
      <CrewMemberList initial={crewMemberSummaries(members, crew.captain_id)}
        games={captain ? activeGames.map(game => ({
          id: game.id, label: `${game.sport} · ${gameTime.format(starts(game.starts_at))} IST`,
        })) : []}
        initialResponses={captain ? crewResponsesByGame(members, rsvps, activeGames.map(game => game.id)) : {}} />
    </section>
    {captain && <section className={`${styles.card} ${crewStyles.section}`} id="plan">
      <h2>{source ? 'Confirm next game' : 'Plan a game'}</h2>
      {venues.length > 0 ? <form key={source?.id ?? 'new'} className={styles.editForm} action={planCrewGame.bind(null, id)}>
        <div className={crewStyles.fields}>
          <label htmlFor="crew-sport">Sport
            <select id="crew-sport" name="sport" className={styles.input} defaultValue={source?.sport} required>{sports.map(sport => <option key={sport}>{sport}</option>)}</select>
          </label>
          <label htmlFor="crew-venue">Venue
            <select id="crew-venue" name="venue" className={styles.input} defaultValue={source?.venue_id} required>{venues.map(venue => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select>
          </label>
          <label htmlFor="crew-date">Date
            <input id="crew-date" name="date" type="date" className={styles.input} min={istNow().date} defaultValue={draft?.date} required />
          </label>
          <label htmlFor="crew-time">Start time (IST)
            <input id="crew-time" name="time" type="time" className={styles.input} defaultValue={draftTime} required />
          </label>
          <label htmlFor="crew-minutes">Duration in minutes
            <input id="crew-minutes" name="minutes" type="number" min={15} max={480} className={styles.input} defaultValue={source ? (starts(source.ends_at) - starts(source.starts_at)) / 60_000 : 60} required />
          </label>
        </div>
        <div className={styles.editActions}><button className={styles.primaryBtn}>Confirm game plan</button></div>
      </form> : <p>No venues are currently available for planning.</p>}
    </section>}
    </div>
    </div>
    </div>
  </CrewLive>;
}
