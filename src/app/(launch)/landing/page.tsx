import Footer from '@/modules/web/frontend/Footer';
import { getDb } from '@/modules/shared/database/store';
import { listPublicTurfs } from '@/modules/web/database/queries';
import { homeDeals } from '@/modules/web/lib/home-deals';
import { shortHour } from '@/modules/shared/lib/format';
import { getSettings } from '@/modules/web/database/queries';
import BookingLink from '@/modules/web/frontend/launch/_ui/BookingLink';
import InterestForm from '@/modules/web/frontend/launch/_ui/InterestForm';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { isIndexableTurf, ogBase } from '@/modules/web/lib/seo';
import JsonLd from '@/modules/web/frontend/JsonLd';
import { organizationSchema, websiteSchema } from '@/modules/web/lib/schema';
import { absoluteUrl, areaSlug, SITE_CITY } from '@/modules/web/lib/site';
import { SPORTS, sportSlug } from '@/modules/web/lib/sports';
import { listAreas } from '@/modules/web/database/queries';
import styles from './landing.module.css';

export const revalidate = 60;

const title = 'OYUN Turf Booking in Mangalore | Football & Box Cricket';
const description = 'Book turfs and courts in Mangalore online for football, box cricket, badminton and pickleball. Compare prices, see open slots and book with OYUN.';
export const metadata: Metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: '/' },
  openGraph: { ...ogBase('/'), title, description },
};
const sports = ['Football', 'Box cricket', 'Badminton', 'Pickleball'];
export default async function LandingPage() {
  const [settings, turfs, db] = await Promise.all([getSettings(), listPublicTurfs(), getDb()]);
  const venues = new Map(turfs.map(venue => [venue.id, venue]));
  const deals = homeDeals(db.offers, new Set(venues.keys())).slice(0, 3);
  const listed = turfs.filter(isIndexableTurf);
  const areas = listAreas(listed).filter((area) => area !== SITE_CITY);
  const offered = SPORTS.filter((sport) => listed.some((turf) => turf.sports.some((s) => s.toLowerCase() === sport.value.toLowerCase())));
  const venueList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Turfs and courts in ${SITE_CITY}`,
    itemListElement: listed.map((turf, i) => ({ '@type': 'ListItem', position: i + 1, name: turf.name, url: absoluteUrl(`/arenas/${turf.id}`) })),
  };
  const picks = [...turfs].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured)).slice(0, 4);
  return <div className={styles.page} data-marketing-landing>
    <JsonLd data={[organizationSchema(settings.supportEmail, settings.supportPhone), websiteSchema(), venueList]} />
    <header className={styles.header}>
      <Link prefetch={false} href="/" className={styles.brand} aria-label="OYUN home"><Image src="/oyun-icon.svg" width={36} height={36} alt="" /><span>OYUN</span></Link>
      <nav aria-label="Landing navigation"><Link prefetch={false} href="/about">About us</Link><Link prefetch={false} href="/list-turf">List your venue</Link><Link prefetch={false} href="/arenas" className={styles.button}>Browse venues</Link></nav>
    </header>
    <main id="main">
      {/* Start the hero download before the markup that uses it is parsed: one preload per picture source that a browser can pick */}
      <link rel="preload" as="image" type="image/avif" media="(max-width: 480px)" imageSrcSet="/landing/night-football-mobile-480.avif 480w, /landing/night-football-mobile-768.avif 768w" imageSizes="100vw" fetchPriority="high" />
      <link rel="preload" as="image" type="image/avif" media="(min-width: 481px)" imageSrcSet="/landing/night-football-640.avif 640w, /landing/night-football-960.avif 960w, /landing/night-football-1440.avif 1440w, /landing/night-football-2200.avif 2200w" imageSizes="(max-width: 1440px) 100vw, 1440px" fetchPriority="high" />
      <section className={styles.hero} aria-labelledby="landing-title">
        <picture>
          <source media="(max-width: 480px)" type="image/avif" srcSet="/landing/night-football-mobile-480.avif 480w, /landing/night-football-mobile-768.avif 768w" sizes="100vw" />
          <source media="(max-width: 480px)" type="image/webp" srcSet="/landing/night-football-mobile-480.webp 480w, /landing/night-football-mobile-768.webp 768w" sizes="100vw" />
          <source type="image/avif" srcSet="/landing/night-football-640.avif 640w, /landing/night-football-960.avif 960w, /landing/night-football-1440.avif 1440w, /landing/night-football-2200.avif 2200w" sizes="(max-width: 1440px) 100vw, 1440px" />
          <source type="image/webp" srcSet="/landing/night-football-640.webp 640w, /landing/night-football-960.webp 960w, /landing/night-football-1440.webp 1440w, /landing/night-football-2200.webp 2200w" sizes="(max-width: 1440px) 100vw, 1440px" />
          <Image src="/landing/night-football.jpg" alt="An aerial view of a floodlit football pitch at night" fill unoptimized loading="eager" fetchPriority="high" className={styles.heroPhoto} />
        </picture>
        <div className={styles.heroContent}><h1 id="landing-title">Find your pitch.<br /><em>Play your game.</em></h1><div className={styles.actions}><Link prefetch={false} href="/arenas" className={styles.lightButton}>Browse venues</Link><Link prefetch={false} href="/list-turf" className={styles.outlineButton}>List your venue</Link></div></div>
      </section>
      <section className={styles.notify} aria-labelledby="notify-title"><div><h2 id="notify-title">Be first on the ground</h2><p>Get a message when online booking goes live.</p></div><InterestForm className={styles.notifyForm} inputClassName={styles.notifyInput} buttonClassName={styles.notifyButton} noteClassName={styles.notifyNote} /></section>
      {picks.length > 0 && <section className={styles.venues} aria-labelledby="venues-title"><div className={styles.offersHead}><div><p className={styles.eyebrow}>Make room for play</p><h2 id="venues-title">Venues to play at</h2></div><Link prefetch={false} href="/arenas" className={styles.textLink}>See all {turfs.length} venues</Link></div>
        <div className={styles.venueGrid}>{picks.map(venue => <Link prefetch={false} key={venue.id} href={`/arenas/${venue.id}`} className={styles.venueCard}>
          <span className={styles.venueImage}>{venue.images[0] ? <Image src={venue.images[0]} alt="" fill sizes="(max-width: 760px) 100vw, 25vw" /> : null}</span>
          <span className={styles.venueBody}><strong>{venue.name}</strong><span>{venue.area || venue.city} · {venue.sports.slice(0, 2).join(', ')}</span></span>
        </Link>)}</div></section>}
      <section className={styles.offers} aria-labelledby="landing-offers-title"><div className={styles.offersHead}><div><p className={styles.eyebrow}>More play, better value</p><h2 id="landing-offers-title">Deals worth playing for.</h2></div><Link prefetch={false} href="/offers" className={styles.textLink}>View all offers</Link></div>
        {deals.length > 0 ? <div className={styles.offerGrid}>{deals.map(offer => <article key={offer.id}><span className={styles.offerBadge}>{offer.percentOff}% off</span><p>{offer.period}</p><h3>{venues.get(offer.turfId)!.name}</h3><span className={styles.offerHours}>{shortHour(offer.startHour)} – {shortHour(offer.endHour)}</span><Link prefetch={false} href={`/arenas/${offer.turfId}`}>View eligible slots</Link></article>)}</div> : <div className={styles.offersEmpty}><div><h3>Your next game is waiting.</h3><p>No daytime discounts are active right now. Explore venues and find an available slot.</p></div><BookingLink className={styles.button}>Explore venues</BookingLink></div>}
      </section>
      <div className={styles.sports} aria-label="Sports on OYUN">{sports.map(sport => <span key={sport}>{sport}</span>)}</div>
      {listed.length > 0 && <section className={styles.venueLinks} aria-labelledby="venue-links-title">
        <h2 id="venue-links-title">Turfs and courts in {SITE_CITY}</h2>
        <ul className={styles.venueLinkList}>{listed.map(turf => <li key={turf.id}><Link href={`/arenas/${turf.id}`}>{turf.name}</Link><span>{turf.area}</span></li>)}</ul>
        <h3>By sport</h3>
        <div className={styles.linkChips}>{offered.map(sport => <Link key={sport.value} href={`/sports/${sportSlug(sport.value)}`}>{sport.label} in {SITE_CITY}</Link>)}</div>
        <h3>By area</h3>
        <div className={styles.linkChips}>{areas.map(area => <Link key={area} href={`/turfs/${areaSlug(area)}`}>Turfs in {area}</Link>)}</div>
      </section>}
      <section className={styles.owner} aria-labelledby="owner-title"><h2 id="owner-title">Own a venue?</h2><p>List it on OYUN and help players find their next game.</p><Link prefetch={false} href="/list-turf" className={styles.lightButton}>List your venue</Link></section>
    </main>
    <Footer supportEmail={settings.supportEmail} />
  </div>;
}
